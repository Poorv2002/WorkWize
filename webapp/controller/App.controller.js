// sap.ui.define(["./BaseController"], function (BaseController) {
// 	"use strict";

// 	return BaseController.extend("sap.employeeapp.controller.App", {

// 	});
// });

sap.ui.define([
	"sap/ui/core/mvc/Controller",
],function(Controller){
   "use strict";
	return Controller.extend("sap.employeeapp.controller.App",{
       onInit(){
		console.log("App controller loaded");
	   }
	})
})
