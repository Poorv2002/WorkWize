sap.ui.define([
    "sap/ui/core/UIComponent",
    "sap/ui/Device",
    "sap/ui/model/json/JSONModel",
    "sap/base/Log"
], function (UIComponent, Device, JSONModel, Log) {
    "use strict";

    return UIComponent.extend("sap.employeeapp.Component", {
        metadata: {
            manifest: "json",
            interfaces: ["sap.ui.core.IAsyncContentCreation"]
        },

        init: function () {
            try {
                UIComponent.prototype.init.apply(this, arguments);
                // Set explicit component ID
                this.getComponentId();
                this._initializeRouter();
                this._setDeviceModel();
                this._setEmployeeModel();
                Log.info("Component initialized successfully");

            } catch (oError) {
                Log.error("Component initialization failed: " + oError.message);
                throw oError;
            }
        },
        getComponentId: function () {
            return this.getId();

        },

        _initializeRouter: function () {
            if (this.getRouter()) {
                // this.getRouter().attachBeforeRouteMatched(this._checkAuth, this);
                this.getRouter().attachRouteMatched(this._checkAuth, this);
                this.getRouter().initialize();
                Log.debug("Router initialized");
            } else {
                Log.warning("No router configuration found in manifest");
            }
        },
        _checkAuth: function (oEvent) {
            var sRouteName = oEvent.getParameter("name");
            var bLoggedIn = localStorage.getItem("isLoggedIn") === "true";
            var userRole = localStorage.getItem("userRole"); // 👈 get role

            // If not logged in, allow only "login" route
            if (!bLoggedIn && sRouteName !== "login") {
                this.getRouter().navTo("login", {}, true);
                return;
            }

            // If logged in, prevent navigating back to login
            if (bLoggedIn && sRouteName === "login") {
                if (userRole === "admin") {
                    this.getRouter().navTo("home", {}, true);
                } else if (userRole === "employee") {
                    this.getRouter().navTo("employeeMain", {}, true);
                }
                return;
            }

            // 🔒 Role-based restrictions
            if (userRole === "employee" && sRouteName === "home") {
                // Employee trying to access admin route
                this.getRouter().navTo("employeeMain", {}, true);
                return;
            }

            if (userRole === "admin" && sRouteName === "employeeMain") {
                // Admin trying to access employee-only route
                this.getRouter().navTo("home", {}, true);
                return;
            }
        },
        _setDeviceModel: function () {
            var oDeviceModel = new JSONModel(Device);
            oDeviceModel.setDefaultBindingMode("OneWay");
            this.setModel(oDeviceModel, "device");
        },

        _setEmployeeModel: function () {
            var oEmployeeData = {
                Employee: { name: "", email: "" },
                Work: { department: "", role: "" }
            };
            var oEmployeeModel = new JSONModel(oEmployeeData);
            this.setModel(oEmployeeModel, "employeeModel");
        },

        destroy: function () {
            UIComponent.prototype.destroy.apply(this, arguments);
        },

        getContentDensityClass: function () {
            if (!this._sContentDensityClass) {
                this._sContentDensityClass = Device.support.touch ? "sapUiSizeCozy" : "sapUiSizeCompact";
            }
            return this._sContentDensityClass;
        }
    });
});

