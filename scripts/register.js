if (typeof AmazonCognitoIdentity === "undefined") {
  alert("Cognito SDK failed to load. Please refresh.");
  throw new Error("AmazonCognitoIdentity not loaded");
}

/* =======================
   HELPERS
   ======================= */
const $ = (sel) => document.querySelector(sel);

function showError(msg) {
  errBox.textContent = msg;
  errBox.style.display = "block";
  okBox.style.display = "none";
}

function showSuccess(msg) {
  okBox.textContent = msg;
  okBox.style.display = "block";
  errBox.style.display = "none";
}

/* =======================
   ELEMENTS
   ======================= */
const form   = $("#registerForm");
const btn    = $("#btnRegister");
const errBox = $("#err");
const okBox  = $("#ok");

/* =======================
   VALIDATION
   ======================= */
function validateForm() {
  const userName = $("#userName").value.trim();
  const phoneNo  = $("#phoneNo").value.trim();
  const email    = $("#email").value.trim();
  const password = $("#password").value;
  const confirm  = $("#confirmPassword").value;

  if (!userName) return { ok: false, msg: "Username is required." };
  if (!phoneNo)  return { ok: false, msg: "Phone number is required." };
  if (!email)    return { ok: false, msg: "Email is required." };

  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return { ok: false, msg: "Please enter a valid email address." };
  }

  if (password.length < 6) {
    return { ok: false, msg: "Password must be at least 6 characters." };
  }

  if (password !== confirm) {
    return { ok: false, msg: "Passwords do not match." };
  }

  return {
    ok: true,
    data: { userName, phoneNo, email, password }
  };
}

/* =======================
   SUBMIT HANDLER
   ======================= */
form.addEventListener("submit", (e) => {
  e.preventDefault();

  errBox.style.display = "none";
  okBox.style.display  = "none";

  const validation = validateForm();
  if (!validation.ok) {
    showError(validation.msg);
    return;
  }

  btn.disabled = true;
  btn.textContent = "Registering…";

  const { userName, phoneNo, email, password } = validation.data;

  // Cognito requires phone numbers in E.164 format
  const formattedPhone =
    phoneNo.startsWith("+") ? phoneNo : "+94" + phoneNo;

  // Store user-friendly data as ATTRIBUTES
  const attributes = [
    new AmazonCognitoIdentity.CognitoUserAttribute({
      Name: "email",
      Value: email
    }),
    new AmazonCognitoIdentity.CognitoUserAttribute({
      Name: "name",
      Value: userName
    }),
    new AmazonCognitoIdentity.CognitoUserAttribute({
      Name: "phone_number",
      Value: formattedPhone
    })
  ];

  cognitoPool.signUp(
    email,
    password,
    attributes,
    null,
    (err, result) => {
      btn.disabled = false;
      btn.textContent = "Sign Up";

      if (err) {
        showError(err.message || "Registration failed");
        return;
      }

      showSuccess(
        "Registration successful! Please check your email to verify your account."
      );

      setTimeout(() => {
        window.location.href = "index.html";
      }, 1200);
    }
  );
});
