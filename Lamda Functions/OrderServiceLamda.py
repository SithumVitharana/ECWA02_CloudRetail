import json
import os
import boto3
import base64
import uuid
import logging
from datetime import datetime
from decimal import Decimal
from boto3.dynamodb.conditions import Key

logger = logging.getLogger()
logger.setLevel(logging.INFO)

dynamodb = boto3.resource("dynamodb")
sns = boto3.client("sns")

orders_table = dynamodb.Table(os.environ["ORDERS_TABLE"])
products_table = dynamodb.Table(os.environ["PRODUCTS_TABLE"])
SNS_TOPIC_ARN = os.environ["ORDER_CREATED_TOPIC_ARN"]


# ----------------
# RESPONSE HELPER
# ----------------
def response(status, body):
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "*",
            "Access-Control-Allow-Methods": "*"
        },
        "body": json.dumps(body)
    }


def decimal_to_native(obj):
    if isinstance(obj, list):
        return [decimal_to_native(i) for i in obj]
    if isinstance(obj, dict):
        return {k: decimal_to_native(v) for k, v in obj.items()}
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    return obj


# ---------------------
# JWT CLAIM EXTRACTION
# ---------------------
def get_user_claims(event):
    headers = event.get("headers") or {}

    auth_header = headers.get("Authorization") or headers.get("authorization")

    if not auth_header:
        return None

    if auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]
    else:
        token = auth_header

    try:
        payload = token.split(".")[1]
        padded = payload + "=" * (-len(payload) % 4)
        decoded = base64.urlsafe_b64decode(padded)

        return json.loads(decoded)

    except Exception as e:
        logger.error("JWT Decode Failed: %s", str(e))
        return None


# -------------
# MAIN HANDLER
# -------------
def lambda_handler(event, context):

    logger.info("Received event: %s", json.dumps(event))

    route_key = event.get("routeKey")
    body = json.loads(event.get("body", "{}")) if event.get("body") else {}

    # ------------------
    # AUTHENTICATE USER
    # ------------------
    claims = get_user_claims(event)

    if not claims:
        return response(401, {"message": "Unauthorized"})

    user_id = claims.get("sub")
    user_email = claims.get("email")

    logger.info(f"User authenticated: {user_id}")

    # -------------
    # POST /orders
    # -------------
    if route_key == "POST /orders":

        product_id = body.get("productID")
        quantity = int(body.get("quantity", 0))

        if not product_id or quantity <= 0:
            return response(400, {"message": "Invalid order request"})

        product_res = products_table.get_item(Key={"productID": product_id})
        product = product_res.get("Item")

        if not product:
            return response(404, {"message": "Product not found"})

        stock = int(product.get("stock", 0))
        unit_price = int(product.get("price", 0))

        if stock < quantity:
            return response(400, {"message": "Insufficient stock"})

        # ----------------
        # Stock reduction
        # ----------------
        try:
            products_table.update_item(
                Key={"productID": product_id},
                UpdateExpression="SET stock = stock - :q",
                ConditionExpression="stock >= :q",
                ExpressionAttributeValues={":q": quantity}
            )

        except Exception:
            return response(400, {"message": "Stock update failed"})

        # --------------------
        # Create Order Record
        # --------------------
        order_id = f"ORD-{uuid.uuid4().hex[:8]}"

        order_item = {
            "userID": user_id,
            "orderID": order_id,
            "productID": product_id,
            "productName": product["productName"],
            "quantity": quantity,
            "unitPrice": unit_price,
            "totalPrice": quantity * unit_price,
            "status": "CONFIRMED",
            "placedAt": datetime.utcnow().isoformat()
        }

        orders_table.put_item(Item=order_item)

        # -----------------------
        # SNS Confirmation Email
        # -----------------------
        sns.publish(
            TopicArn=SNS_TOPIC_ARN,
            Subject="Order Confirmation",
            Message=json.dumps({
                "orderID": order_id,
                "productName": product["productName"],
                "quantity": quantity,
                "totalPrice": quantity * unit_price,
                "email": user_email
            }, indent=2)
        )

        return response(201, {
            "message": "Order placed successfully",
            "orderID": order_id
        })

    # --------------------
    # GET /orders (USERS)
    # --------------------
    if route_key == "GET /orders":

        logger.info(f"Fetching orders for user {user_id}")

        db_res = orders_table.query(
            KeyConditionExpression=Key("userID").eq(user_id),
            ScanIndexForward=False
        )

        return response(200, decimal_to_native(db_res.get("Items", [])))

    # ------------------
    # Unsupported Route
    # ------------------
    return response(400, {"message": "Unsupported route"})
