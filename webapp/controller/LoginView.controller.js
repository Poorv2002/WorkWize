sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",
  "sap/m/MessageToast",
  "sap/m/MessageBox",
  "sap/employeeapp/firebaseConfig"
], function (Controller, JSONModel, MessageToast, MessageBox, FirebaseConfig) {
  "use strict";

  return Controller.extend("sap.employeeapp.controller.LoginView", {
    onInit: function () {
      console.log("LoginView controller loaded");

      // Clear input fields explicitly
      if (this.byId("email")) this.byId("email").setValue("");
      if (this.byId("password")) this.byId("password").setValue("");

      // ✅ Only attach if method exists
      if (typeof this._onLoginMatched === "function") {
        var oRouter = this.getOwnerComponent().getRouter();
        oRouter.getRoute("login").attachPatternMatched(this._onLoginMatched, this);
      }
    },

    onLogin: async function () {
      const name = this.byId("email").getValue().trim();
      const password = this.byId("password").getValue().trim();

      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!name || !password) {
        MessageBox.error("Both email and password are required");
        return;
      }

      if (!emailPattern.test(name)) {
        MessageBox.error("Please enter a valid email address.");
        return;
      }

      try {
        // Firebase sign-in
        const userCredential = await FirebaseConfig.auth.signInWithEmailAndPassword(name, password);
        const user = userCredential.user;

        // Get role from Firestore
        const doc = await FirebaseConfig.db.collection("users").doc(user.uid).get();
        if (!doc.exists) {
          MessageBox.error("Role info not found in Firestore.");
          return;
        }

        const role = doc.data().role;

        // Save login status and role
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("userRole", role);

        // Direct navigation
        if (role === "admin") {
          this.getOwnerComponent().getRouter().navTo("main", {}, true);
        } else if (role === "employee") {
          this.getOwnerComponent().getRouter().navTo("employeeMain", {}, true);
        }

        // Navigation handled by Component.js _checkAuth()
        MessageToast.show("Login successful!");

      } catch (error) {
        console.error("Login error:", error);
        MessageBox.error("Login failed. Please check your credentials.");
      }
    },

    // Optional: restore _onLoginMatched
    _onLoginMatched: function () {
      if (this.byId("email")) this.byId("email").setValue("");
      if (this.byId("password")) this.byId("password").setValue("");
    }

  });
});

