sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/employeeapp/firebaseConfig",
    "../model/formatter"
], (Controller, JSONModel, MessageToast, firebase, formatter) => {
    "use strict"
    return Controller.extend("sap.employeeapp.controller.Timesheet", {
        formatter: formatter,

        onInit() {
            this.oModel = new JSONModel();
            this.getView().setModel(this.oModel, "Timesheet");

            //  Start live listener instead of one-time fetch
            this.listenTimesheet();
        },

        //  Real-time listener
        listenTimesheet: function () {
            try {
                firebase.db
                    .collection("Timesheet")
                    .where("status", "==", "Pending")
                    .onSnapshot((snapshot) => {
                        const sheet = [];
                        snapshot.forEach(doc => {
                            const data = doc.data();
                            const entry = {
                                docId: doc.id,   // Always unique ID
                                name: data.employeeName,
                                submittedAt: data.submittedAt,
                                hoursWorked: data.time?.hoursWorked,
                                overtimeHours: data.time?.overtimeHours,
                                totalHours: data.time?.totalHours,
                                status: data.status || "Pending",
                                projectId: data.projectId,
                            };
                            sheet.push(entry);
                        });

                        this.oModel.setProperty("/timesheet", sheet); // ✅ Auto-updates UI
                        console.log("Live Timesheet Data:", sheet);
                    });
            } catch (error) {
                console.log("Error in real-time listener:", error);
            }
        },

        // ✅ Approve timesheet
        onApprove: async function (oEvent) {
            const oButton = oEvent.getSource();
            const oContext = oButton.getParent().getBindingContext("Timesheet");
            const Id = oContext ? oContext.getProperty("projectId") : null;

            console.log("Project ID:", Id);

            try {
                const sheetRef = await firebase.db.collection("Timesheet")
                    .where("projectId", "==", Id)
                    .get();

                if (!sheetRef.empty) {
                    sheetRef.forEach(async (doc) => {
                        await firebase.db.collection("Timesheet").doc(doc.id).update({
                            status: "Approved"
                        });
                    });

                    MessageToast.show("Timesheet approved successfully!");
                   
                } else {
                    MessageToast.show("No matching timesheet found!");
                }

            } catch (error) {
                console.error("Error approving timesheet:", error);
                MessageToast.show("Error approving timesheet");
            }
        },

        // ✅ Reject timesheet
        onRejectSheet: async function (oEvent) {
            const oButton = oEvent.getSource();
            const docId = oButton.getCustomData()[0].getValue();
            console.log("Rejecting Doc ID:", docId);

            try {
                await firebase.db.collection("Timesheet").doc(docId).delete();
                MessageToast.show("Timesheet rejected successfully");
            } catch (error) {
                console.error("Error rejecting timesheet:", error);
                MessageToast.show("Error rejecting timesheet");
            }
        }
    })
});
