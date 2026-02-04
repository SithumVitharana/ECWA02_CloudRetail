/* =======================
   HELPERS
   ======================= */
const $ = (sel) => document.querySelector(sel);

function showError(msg) {
  errBox.textContent = msg;
  errBox.style.display = "block";
}

function clearError() {
  errBox.style.display = "none";
}

/* =======================
   ELEMENTS
   ======================= */
const form   = $("#loginForm");
const btn    = $("#btnLogin");
const errBox = $("#err");

/* =======================
   COGNITO SETUP
   ======================= */
const poolData = {
  UserPoolId: USER_POOL_ID,
  ClientId: USER_POOL_CLIENT_ID
};

const userPool = new AmazonCognitoIdentity.CognitoUserPool(poolData);

/* =======================
   JWT DECODER
   ======================= */
function parseJwt(token) {
  const base64Url = token.split(".")[1];
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(base64));
}

/* =======================
   LOGIN HANDLER
   ======================= */
form.addEventListener("submit", (e) => {
  e.preventDefault();
  clearError();

  const username = $("#email").value.trim();
  const password = $("#password").value;

  if (!username || !password) {
    showError("Email and password are required.");
    return;
  }

  btn.disabled = true;
  btn.textContent = "Signing in…";

  const authDetails = new AmazonCognitoIdentity.AuthenticationDetails({
    Username: username,
    Password: password
  });

  const cognitoUser = new AmazonCognitoIdentity.CognitoUser({
    Username: username,
    Pool: userPool
  });

  cognitoUser.authenticateUser(authDetails, {
    onSuccess: (result) => {

      /* =======================
         TOKENS
      ======================= */
      const accessToken = result.getAccessToken().getJwtToken();
      const idToken     = result.getIdToken().getJwtToken();

      // Store tokens
      localStorage.setItem("accessToken", accessToken);
      localStorage.setItem("idToken", idToken);

      /* =======================
         GROUP CHECK (FIXED)
      ======================= */

      // Decode ACCESS token (groups appear here)
      const payload = parseJwt(accessToken);

      const groups = payload["cognito:groups"] || [];

      console.log("User Groups:", groups);

      /* =======================
         REDIRECT
      ======================= */
      if (groups.includes("Admins")) {
        window.location.href = "dashboard.html";
      } else {
        window.location.href = "home.html";
      }
    },

    onFailure: (err) => {
      btn.disabled = false;
      btn.textContent = "Login";

      showError(err.message || "Login failed");
    },

    mfaRequired: () => {
      showError("MFA is enabled but not implemented in UI.");
      btn.disabled = false;
      btn.textContent = "Login";
    }
  });
});
