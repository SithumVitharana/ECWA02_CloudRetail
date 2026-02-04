import json
import os
import boto3
import base64
from boto3.dynamodb.conditions import Attr
from decimal import Decimal

# ---------
# DynamoDB
# ---------
dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table(os.environ["PRODUCTS_TABLE"])


def decimal_to_native(obj):
    if isinstance(obj, list):
        return [decimal_to_native(i) for i in obj]
    if isinstance(obj, dict):
        return {k: decimal_to_native(v) for k, v in obj.items()}
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    return obj


# -------------
# CORS HEADERS
# -------------
CORS_HEADERS = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "content-type,authorization",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS"
}


def response(status, body):
    return {
        "statusCode": status,
        "headers": CORS_HEADERS,
        "body": json.dumps(body)
    }


# -------------------
# JWT Decode Helpers
# -------------------
def get_jwt_claims(event):

    auth_header = (
        event.get("headers", {}).get("Authorization")
        or event.get("headers", {}).get("authorization")
    )

    if not auth_header or not auth_header.startswith("Bearer "):
        return None

    token = auth_header.split(" ")[1]

    try:
        payload_part = token.split(".")[1]
        padded = payload_part + "=" * (-len(payload_part) % 4)
        decoded = base64.urlsafe_b64decode(padded)
        return json.loads(decoded)
    except Exception:
        return None


def is_admin(event):
    claims = get_jwt_claims(event)
    if not claims:
        return False

    groups = claims.get("cognito:groups", [])

    if isinstance(groups, str):
        groups = [groups]

    return "Admins" in groups


# ---------------
# Lambda Handler
# ---------------
def lambda_handler(event, context):

    try:
        route_key = event.get("routeKey", "")
        path_params = event.get("pathParameters") or {}
        body = json.loads(event.get("body", "{}")) if event.get("body") else {}

        if route_key.startswith("OPTIONS"):
            return {
                "statusCode": 200,
                "headers": CORS_HEADERS,
                "body": ""
            }

        # ============================
        # GET /products (USERS/ADMIN)
        # ============================
        if route_key == "GET /products":

            db_res = table.scan(
                FilterExpression=Attr("status").ne("DELETED")
            )

            return response(
                200,
                decimal_to_native(db_res.get("Items", []))
            )

        # ========================================
        # GET /products/{productID} (USERS/ADMIN)
        # ========================================
        if route_key == "GET /products/{productID}":

            product_id = path_params.get("productID")

            if not product_id:
                return response(400, {"message": "productID is required"})

            db_res = table.get_item(Key={"productID": product_id})
            item = db_res.get("Item")

            if not item or item.get("status") == "DELETED":
                return response(404, {"message": "Product not found"})

            return response(200, decimal_to_native(item))

        # =======================
        # POST /products (ADMIN)
        # =======================
        if route_key == "POST /products":

            if not is_admin(event):
                return response(403, {"message": "Admin access required"})

            required = ["productID", "productName", "price", "stock"]

            for field in required:
                if field not in body:
                    return response(400, {"message": f"Missing field: {field}"})

            item = {
                "productID": body["productID"],
                "productName": body["productName"],
                "price": body["price"],
                "stock": body["stock"],
                "status": "ACTIVE"
            }

            table.put_item(
                Item=item,
                ConditionExpression="attribute_not_exists(productID)"
            )

            return response(201, {"message": "Product created successfully"})

        # ==================================
        # PUT /products/{productID} (ADMIN)
        # ==================================
        if route_key == "PUT /products/{productID}":

            if not is_admin(event):
                return response(403, {"message": "Admin access required"})

            product_id = path_params.get("productID")

            if not product_id:
                return response(400, {"message": "productID is required"})

            update_fields = []
            expr_values = {}
            expr_names = {}

            for field in ["productName", "price", "stock", "status"]:
                if field in body:
                    update_fields.append(f"#{field} = :{field}")
                    expr_values[f":{field}"] = body[field]
                    expr_names[f"#{field}"] = field

            if not update_fields:
                return response(400, {"message": "No update fields provided"})

            table.update_item(
                Key={"productID": product_id},
                UpdateExpression="SET " + ", ".join(update_fields),
                ExpressionAttributeNames=expr_names,
                ExpressionAttributeValues=expr_values,
                ConditionExpression="attribute_exists(productID)"
            )

            return response(200, {"message": "Product updated successfully"})

        # =====================================
        # DELETE /products/{productID} (ADMIN)
        # =====================================
        if route_key == "DELETE /products/{productID}":

            if not is_admin(event):
                return response(403, {"message": "Admin access required"})

            product_id = path_params.get("productID")

            if not product_id:
                return response(400, {"message": "productID is required"})

            table.update_item(
                Key={"productID": product_id},
                UpdateExpression="SET #s = :deleted",
                ExpressionAttributeNames={"#s": "status"},
                ExpressionAttributeValues={":deleted": "DELETED"},
                ConditionExpression="attribute_exists(productID)"
            )

            return response(200, {"message": "Product soft deleted successfully"})

        # ============================
        # Unsupported Route Fallback
        # ============================
        return response(400, {"message": f"Unsupported route: {route_key}"})

    except Exception as e:
        return response(500, {"error": str(e)})
