sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/core/Fragment",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/employeeapp/firebaseConfig",
    "sap/employeeapp/model/formatter"
    // your firebase config module
], function (Controller, JSONModel, Filter, Fragment, FilterOperator, Sorter, firebase, formatter) {
    "use strict";

    return Controller.extend("sap.employeeapp.controller.Employee.EmployeeReports", {
        formatter: formatter,
        onInit: function () {
            this._loadAllReport();
            this._getCurrentUser();
        },
        _getCurrentUser: function () {
            return new Promise((resolve, reject) => {
                firebase.auth.onAuthStateChanged(async (currentUser) => {
                    if (!currentUser) {
                        MessageToast.show("User not logged in.");
                        console.log("UID: null");
                        return reject("No user logged in");
                    }

                    try {
                        const uid = currentUser.uid;
                        console.log("UID:", uid);

                        const snapshot = await firebase.db
                            .collection("employees")
                            .where("uid", "==", uid)
                            .limit(1)
                            .get();

                        if (snapshot.empty) {
                            MessageToast.show("Employee profile not found.");
                            return reject("Employee profile not found");
                        }

                        const employeeDoc = snapshot.docs[0];
                        const employeeData = {
                            id: employeeDoc.id,
                            ...employeeDoc.data()
                        };

                        // avoid using  global model 
                         const oModel = new JSONModel({ employee: employeeData });
                          this.getView().setModel(oModel, "Employee");
                        // sap.ui.getCore().setModel(oEmployeeModel, "EmployeeModel");
                            console.log("Employee data:", employeeData);
                        resolve(employeeData);
                    } catch (error) {
                        console.error("Error fetching employee:", error);
                        reject(error);
                    }
                });
            });
        },
        // Load leave data from Firestore
        _loadAllReport: async function () {
            const employee = await this._getCurrentUser();
            if (!employee || !employee.name) return;
            console.log("Employee object:", employee);
            const snapshot = await firebase.db.collection("LeaveRequests").where("name", "==", employee.name).get();

            const fetchLeave = snapshot.docs.map(doc => {
                return {
                    id: doc.id,
                    ...doc.data(),
                    //  timestamp: data.timestamp?.toDate ? data.timestamp.toDate() : null
                };
            })
            console.log(fetchLeave)
            // Bind data to model
            const aModel = new JSONModel({ LeaveRequests: fetchLeave });
            this.getView().setModel(aModel, "leaveRequests");
            //for timesheet
            const queryshot = await firebase.db.collection("Timesheet").where("employeeName", "==", employee.name).get();

            const fetchSheet = queryshot.docs.map(doc => {
                return {
                    id: doc.id,
                    ...doc.data(),

                };
            })
            console.log(fetchSheet)
            // Bind data to model
            const oModel = new JSONModel({ Timesheet: fetchSheet });
            this.getView().setModel(oModel, "fetchSheet");
            //for project 
            const projectSnap = await firebase.db.collection("Project").where("EmployeeName", "==", employee.name).get();

            const fetchProject = projectSnap.docs.map(doc => {
                return {
                    ...doc.data(),
                    id: doc.id,

                };
            })
            console.log(fetchProject)
            // Bind data to model
            const pModel = new JSONModel({ Project: fetchProject });
            this.getView().setModel(pModel, "fetchProject");
        },
        onDownload: function () {
            const oTabBar = this.byId("ReportsTab");
            const sKey = oTabBar.getSelectedKey();

            switch (sKey) {
                case "leave":
                    this.onDownloadLeave();
                    break;
                case "timesheet":
                    this.onDownloadTimesheet();
                    break;
                case "project":
                    this.onDownloadProject();
                    break;
            }
        },
        onDownloadLeave: function () {
            // Access jsPDF
            const { jsPDF } = window.jspdf;

            // Get Timesheet model data
            const oModel = this.getView().getModel("leaveRequests");
            const aData = oModel.getProperty("/LeaveRequests");
            //    const aModel = new JSONModel({ LeaveRequests: fetchLeave });
            //         this.getView().setModel(aModel, "leaveRequests");

            // Filter only approved rows
            const aApproved = aData.filter(item => item.status === "Approved");

            if (aApproved.length === 0) {
                sap.m.MessageToast.show("No approved timesheets to download");
                return;
            }

            // Create PDF
            const doc = new jsPDF();
            doc.setFontSize(16);
            doc.text("Approved LeaveRequest  Report", 14, 20);

            // Prepare table data
            const tableData = aApproved.map(item => [
                item.name || "",
                item.reason || "",
                item.requestedDays || "",
                item.type || "",
                item.status || "",
                String(item.time?.totalHours || "")
            ]);

            // AutoTable plugin
            doc.autoTable({
                startY: 30,
                head: [['Name', 'Reason', 'RequestedDays', 'Type', 'Status']],
                body: tableData,
                styles: { fontSize: 10, cellWidth: 'wrap' },
                columnStyles: {
                    0: { cellWidth: 30 },  // Date
                    1: { cellWidth: 50 },  // Project Task
                    2: { cellWidth: 35 },  // Role
                    3: { cellWidth: 45 },  // Activity
                    4: { cellWidth: 20 }   // Hours
                }
            });

            // Save PDF
            doc.save("Approved_LeaveRequest.pdf");
        },
        onDownloadTimesheet: function () {
            // Access jsPDF
            const { jsPDF } = window.jspdf;

            // Get Timesheet model data
            const oModel = this.getView().getModel("fetchSheet");
            const aData = oModel.getProperty("/Timesheet");
            // Create PDF
            const doc = new jsPDF();
            doc.setFontSize(16);
            doc.text(" Timesheet Report", 14, 20);

            // Prepare table data
            const tableData = aData.map(item => [
                item.submittedAt || "",
                item.projectName || "",
                item.roleName || "",
                item.activity || "",
                String(item.time?.totalHours || "")
            ]);

            // AutoTable plugin
            doc.autoTable({
                startY: 30,
                head: [['Date', 'Project Task', 'Role', 'Activity', 'Hours']],
                body: tableData,
                styles: { fontSize: 10, cellWidth: 'wrap' },
                columnStyles: {
                    0: { cellWidth: 30 },  // Date
                    1: { cellWidth: 50 },  // Project Task
                    2: { cellWidth: 35 },  // Role
                    3: { cellWidth: 45 },  // Activity
                    4: { cellWidth: 20 }   // Hours
                }
            });

            // Save PDF
            doc.save("Timesheet_Report.pdf");
        },
        onDownloadProject: function () {
            const { jsPDF } = window.jspdf;

            // Get Timesheet model data
            const oModel = this.getView().getModel("fetchProject");
            const aData = oModel.getProperty("/Project");

            //   // Filter only approved rows
            //   const aApproved = aData.filter(item => item.status === "Approved");

            //   if (aApproved.length === 0) {
            //     sap.m.MessageToast.show("No approved timesheets to download");
            //     return;
            //   }

            // Create PDF
            const doc = new jsPDF();
            doc.setFontSize(16);
            doc.text("Project Report", 14, 20);

            // Prepare table data
            const tableData = aData.map(item => [
                item.EmployeeName || "",
                item.team || "",
                item.project || "",
                item.deadline || "",
                item.status || "",
                String(item.time?.totalHours || "")
            ]);

            // AutoTable plugin
            doc.autoTable({
                startY: 30,
                head: [['Name', 'Team', 'Project', 'Deadline', 'Status']],
                body: tableData,
                styles: { fontSize: 10, cellWidth: 'wrap' },
                columnStyles: {
                    0: { cellWidth: 30 },  // Date
                    1: { cellWidth: 20 },  // Project Task
                    2: { cellWidth: 35 },  // Role
                    3: { cellWidth: 35 },  // Activity
                    4: { cellWidth: 30 }   // Hours
                }
            });
            doc.save("Project_Report.pdf");

        }
    });
});
