sap.ui.define([], function () {
    "use strict";
    return {
    statusColor: function(sStatus) {
        console.log("Status value received:", sStatus); // Moved before return
        
        switch ((sStatus || '').toLowerCase()) {
            case "completed":
                return "Success"; // Valid ValueState
            case "active":
            case "current":
                return "Warning"; // Valid ValueState
            case "pending":
                return "Error"; // Valid ValueState
            default:
                return "None"; // Valid ValueState
        }
    }
};
});