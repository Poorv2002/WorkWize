sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/employeeapp/firebaseConfig"
], function (Controller, JSONModel, MessageBox, FirebaseConfig) {
    "use strict";

    return Controller.extend("sap.employeeapp.controller.AdminProfile", {
        onInit: function () {
            //   var oRouter = this.getOwnerComponent().getRouter();
            // oRouter.getRoute("login").attachPatternMatched(this._onLoginMatched, this);
        },

        async onSubmitProfile() {
            const oView = this.getView();

            const Email = oView.byId("Email").getValue();
            const phoneNumber = oView.byId("Phone").getValue();
            const address = oView.byId("address").getValue();
            const Secondaddress = oView.byId("address2").getValue();
            const state = oView.byId("State").getValue();
            const city = oView.byId("City").getValue();
            const pin = oView.byId("pin").getValue();
            const oSelect = oView.byId("countrySelect");   // make sure your Select has id="countrySelect"
            const oSelectedItem = oSelect.getSelectedItem();
            const country = oSelectedItem ? oSelectedItem.getText() : "";
            console.log(country)
            try {
                const profileData = {
                    Email,
                    phoneNumber,
                    address,
                    country,
                    Secondaddress,
                    state,
                    city,
                    pin
                };

                await FirebaseConfig.db.collection("UpdatedProfile").add(profileData);
                this.clearForm();
                MessageBox.success("Profile updated ")

                // 👇 Also add user role info in "users" collection for login navigation

            } catch (error) {
                console.error("Error in updating profile:", error);
                MessageBox.error("Error updating profile");
            }
        },

        // onSignOut: function () {
        //     try {
        //         // var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        //         var oRouter = this.getOwnerComponent().getRouter();
        //          localStorage.clear();

        //         // Optional: clear *all* localStorage
        //         // localStorage.clear();

        //         // Navigate to login, replace history
        //         oRouter.navTo("login", {}, true);
        //     } catch (error) {
        //         console.error("Sign out error:", error);
        //         sap.m.MessageBox.error("Error during sign out");
        //     }
        // },
        async clearForm() {
            this.oView.byId("Email").setValue("");
            this.oView.byId("Phone").setValue("");
            this.oView.byId("address").setValue("");
            this.oView.byId("address2").setValue("");
            this.oView.byId("State").setValue("");
            this.oView.byId("City").setValue("");
            this.oView.byId("pin").setValue("");

        },
        _onLoginMatched: function () {
            // clear fields whenever login page is shown
            this.byId("email").setValue("");
            this.byId("password").setValue("");
        }
        // _loadDashboardData: function () {
        //     // For now we simulate the last login with current date/time
        //     const lastLogin = new Date();

        //     const formattedLogin = this._formatDateTime(lastLogin);

        //     const oModel = new JSONModel({
        //         lastLogin: formattedLogin
        //     });

        //     this.getView().setModel(oModel, "dashboard");
        // },

        // _formatDateTime: function (date) {
        //     const options = {
        //         weekday: "short",   // Tue
        //         month: "short",     // Sep
        //         year: "numeric",    // 2025
        //         day: "2-digit",     // 02
        //         hour: "2-digit",    // 11
        //         minute: "2-digit",  // 45
        //         hour12: false       // 24-hour format
        //     };
        //     return new Intl.DateTimeFormat("en-US", options).format(date);
        // }
    });
});

