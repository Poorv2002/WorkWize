sap.ui.define([
    "sap/ui/core/mvc/Controller"

], function (Controller) {
    "use strict"

    return Controller.extend("sap.employeeapp.controller.Main", {
             onInit() {
            // setTimeout(()=>{
            //     this._loadView("EmployeeDashboard")
            // },0)
             this.getOwnerComponent().getRouter().navTo("Dashboard");
        },
          onItemSelect(oEvent) {
            const sKey = oEvent.getParameter("item").getKey();
            console.log(sKey);
           this.getOwnerComponent().getRouter().navTo(sKey); 
           if(sKey==="logout"){
                 if (sap.ui.getCore().getModel("Employee")) {
                   sap.ui.getCore().setModel(null, "Employee");
             }
            localStorage.clear();
            this.getOwnerComponent().getRouter().navTo("login", {}, true);
        }
    },
        onNavBar: function () {
            console.log("Menu button clicked");
            const sPage = this.byId("topnav");
            const isOpen = sPage.getSideExpanded();
            sPage.setSideExpanded(!isOpen);
        }
    })

})