sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/employeeapp/firebaseConfig",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/employeeapp/model/formatter"
], (Controller, Firebase, JSONModel, MessageToast, formatter) => {
    "use strict";
    return Controller.extend("sap.employeeapp.controller.LeaveApproval", {
        formatter: formatter,

        onInit() {
            this.fetchLeaveSubmission();
        },

        fetchLeaveSubmission() {
            Firebase.db.collection("LeaveRequests")
                .where("status", "==", "Pending Admin Approval")
                .onSnapshot((snapshot) => {
                    const leaveSnapshot = snapshot.docs.map((doc) => ({
                        docId: doc.id,
                        ...doc.data(),
                    }));

                    console.log("Realtime Leave Requests:", leaveSnapshot);

                    const oModel = new JSONModel({ LeaveRequests: leaveSnapshot });
                    this.getView().setModel(oModel, "leaveRequest");
                }, (error) => {
                    console.error("Error fetching LeaveRequests in realtime:", error);
                });
        },

        async approveLeave(oEvent) {
            const now = new Date();
            const dd = String(now.getDate()).padStart(2, "0");
            const mm = String(now.getMonth() + 1).padStart(2, "0");
            const yy = String(now.getFullYear()).slice(-2);
            const today = `${dd}-${mm}-${yy}`;

            const oButton = oEvent.getSource();
            const oContext = oButton.getBindingContext("leaveRequest");

            const docId = oContext.getProperty("docId");
            const empId = oContext.getProperty("id");

            let Annual = oContext.getProperty("currentBalances/AnnualLeave");
            let Personal = oContext.getProperty("currentBalances/PersonalLeave");
            let Sick = oContext.getProperty("currentBalances/SickLeave");
            const days = oContext.getProperty("requestedDays");
            const Type = oContext.getProperty("type");

            if (!Annual || !Personal || !Sick) {
                MessageToast.show("Error in fetching leave balances.");
                return;
            }

            if (Type === "Annual") {
                Annual -= days;
            } else if (Type === "Personal") {
                Personal -= days;
                Annual -= days;
            } else {
                Sick -= days;
                Annual -= days;
            }

            try {
                const status = "Approved";

                await Firebase.db.collection("LeaveRequests").doc(docId).update({
                    status: status,
                    submittedAt: today,
                    currentBalances: {
                        AnnualLeave: Annual,
                        PersonalLeave: Personal,
                        SickLeave: Sick,
                        approval: "Admin"
                    }
                });

                await Firebase.db.collection("leaveBalances").doc(empId).update({
                    AnnualLeave: Annual,
                    PersonalLeave: Personal,
                    SickLeave: Sick
                });

                MessageToast.show("Leave approved successfully!");
                // ⚠️ No need to manually remove from model – handled by Firestore listener
            } catch (error) {
                console.error("Error approving leave:", error);
                MessageToast.show("Error approving leave.");
            }
        },

        async rejectLeave(oEvent) {
            const oButton = oEvent.getSource();
            const id = oButton.getCustomData()[0].getValue();

            try {
                const snapshot = await Firebase.db.collection("LeaveRequests")
                    .where("id", "==", id)
                    .get();

                if (!snapshot.empty) {
                    const deletePromises = snapshot.docs.map(doc => 
                        Firebase.db.collection("LeaveRequests").doc(doc.id).delete()
                    );
                    await Promise.all(deletePromises);

                    MessageToast.show("Leave rejected successfully.");
                    // ⚠️ No need to manually remove from model – Firestore snapshot will auto-refresh
                } else {
                    MessageToast.show("No leave request found to reject.");
                }
            } catch (error) {
                console.error("Error rejecting leave:", error);
                MessageToast.show("Error rejecting leave.");
            }
        }
    });
});
