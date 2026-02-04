/* =======================
   AWS CONFIG
   ======================= */

const AWS_REGION = "us-east-1";
const USER_POOL_ID = "us-east-1_ubdZgdwOv";
const USER_POOL_CLIENT_ID = "3ae3jeiemj889cj5fdidrdjvlc";

// API Gateway
const API_BASE_URL = "https://g6ho66169g.execute-api.us-east-1.amazonaws.com";


/* =======================
   Cognito Pool
   ======================= */
const cognitoPool = new AmazonCognitoIdentity.CognitoUserPool({
  UserPoolId: USER_POOL_ID,
  ClientId: USER_POOL_CLIENT_ID
});
