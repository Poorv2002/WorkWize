sap.ui.define(function () {
	"use strict";

	return {
		statusValue: function (value) {
			console.log(value);
			
			switch(value.toLowerCase()){
				case "active" :
					return "Success"
					break;
			    case  "completed":
					return "Success"
					break;
				case  "pending":
					return "Warning"
					break;
				case "reject":
					return "Error"
					break;
				default:
					return console.log("Error is displaying status")
					break;   
			}
		},
		sheetValue: function (value) {
			console.log(value);
			
			switch(value.toLowerCase()){
				case "approved":
					return "Success"
					break;
				case "pending":
					return "Warning"
					break;
				case "reject":
					return "Error"
					break;
				default:
					return console.log("Error is displaying status")
					break;   
			}
		},
		leaveValue: function (value) {
			console.log(value);
			
			switch(value.toLowerCase()){
				case "approved":
					return "Success"
					break;
				case "Pending Admin Approval" :
				case  "Pending" :
					return "Warning"
					break;
				case "reject":
					return "Error"
					break;
				default:
					return console.log("Error is displaying status")
					break;   
			}
		},
		loadStatus: function (value) {
        if (!value) return "None"; // guard check

    switch(value.toLowerCase()) {
        case "leave":
            return "Success";
        case "present":
            return "Error";
        default:
            console.log("Error is displaying status");
            return "None";
    }
}

	};
});
