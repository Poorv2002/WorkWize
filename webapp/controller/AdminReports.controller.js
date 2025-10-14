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
], function (Controller, JSONModel, Filter, Fragment, FilterOperator, Sorter, firebase,formatter) {
    "use strict";
     
    return Controller.extend("sap.employeeapp.controller.AdminReports", {
        formatter:formatter ,
        onInit: function () {
            this._loadAllReport();
        },
        // Load all reports with real-time updates
        _loadAllReport: function () {
            // ✅ LeaveRequests Realtime
            firebase.db.collection("LeaveRequests")
                .onSnapshot((snapshot) => {
                    const fetchLeave = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    }));
                    console.log("Realtime LeaveRequests:", fetchLeave);

                    const aModel = new JSONModel({ LeaveRequests: fetchLeave });
                    this.getView().setModel(aModel, "leaveRequests");
                }, (error) => {
                    console.error("Error fetching LeaveRequests:", error);
                });

            // ✅ Timesheet Realtime
            firebase.db.collection("Timesheet")
                .onSnapshot((queryshot) => {
                    const fetchSheet = queryshot.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    }));
                    console.log("Realtime Timesheet:", fetchSheet);

                    const oModel = new JSONModel({ Timesheet: fetchSheet });
                    this.getView().setModel(oModel, "fetchSheet");
                }, (error) => {
                    console.error("Error fetching Timesheet:", error);
                });

            // ✅ Project Realtime
            firebase.db.collection("Project")
                .onSnapshot((projectSnap) => {
                    const fetchProject = projectSnap.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    }));
                    console.log("Realtime Project:", fetchProject);

                    const pModel = new JSONModel({ Project: fetchProject });
                    this.getView().setModel(pModel, "fetchProject");
                }, (error) => {
                    console.error("Error fetching Project:", error);
                });
        },
        /** ==========================
          *   FILTER HANDLERS
          ========================== */
        onFilterSelect: function (oEvent) {
            const sKey = oEvent.getParameter("item").getKey(); // "name" or "status"
            const sTabKey = this.byId("reportsTab").getSelectedKey(); // leave / timesheet / project
            let aOptions = [];

            if (sTabKey === "leave") {
                const aLeaves = this.getView().getModel("leaveRequests").getProperty("/LeaveRequests") || [];
                if (sKey === "name") {
                    aOptions = [...new Set(aLeaves.map(item => item.name))].map(n => ({ key: n, text: n }));
                } else if (sKey === "status") {
                    aOptions = [...new Set(aLeaves.map(item => item.status))].map(n => ({ key: n, text: n }));
                } else if (sKey === "all") {
                    this._loadAllReport();
                    const oSelect = this.byId(sTabKey + "Filter--filterSelect");
                    if (oSelect) {
                        oSelect.setSelectedKey("");   // clear selection
                        oSelect.unbindItems();        // remove bound items
                        oSelect.setVisible(false);    // hide Select
                    }
                    return; // stop further processing
                }
            } else if (sTabKey === "timesheet") {
                const aSheets = this.getView().getModel("fetchSheet").getProperty("/Timesheet") || [];
                console.log("Timesheet:", aSheets)
                if (sKey === "name") {
                    aOptions = [...new Set(aSheets.map(item => item.employeeName))].map(n => ({ key: n, text: n }));
                } else if (sKey === "status") {
                    aOptions = [...new Set(aSheets.map(item => item.status))].map(n => ({ key: n, text: n }));
                } else if (sKey === "all") {
                    this._loadAllReport();
                    const oSelect = this.byId(sTabKey + "Filter--filterSelect");
                    if (oSelect) {
                        oSelect.setSelectedKey("");   // clear selection
                        oSelect.unbindItems();        // remove bound items
                        oSelect.setVisible(false);    // hide Select
                    }
                    return; // stop further processing
                }
            } else if (sTabKey === "project") {
                const aProjects = this.getView().getModel("fetchProject").getProperty("/Project") || [];
                if (sKey === "name") {
                    aOptions = [...new Set(aProjects.map(item => item.customer))].map(n => ({ key: n, text: n }));
                } else if (sKey === "status") {
                    aOptions = [...new Set(aProjects.map(item => item.status))].map(n => ({ key: n, text: n }));
                } else if (sKey === "all") {
                    this._loadAllReport();
                    // Find the correct Select inside the active tab
                    const oSelect = this.byId(sTabKey + "Filter--filterSelect");
                    if (oSelect) {
                        oSelect.setSelectedKey("");   // clear selection
                        oSelect.unbindItems();        // remove bound items
                        oSelect.setVisible(false);    // hide Select
                    }
                    return; // stop further processing

                }
            }

            // 🔑 Now target Select instead of ComboBox
            const oSelect = this.byId(sTabKey + "Filter--filterSelect");
            oSelect.setModel(new sap.ui.model.json.JSONModel({ filterOptions: aOptions }));
            oSelect.bindItems({
                path: "/filterOptions",
                template: new sap.ui.core.Item({ key: "{key}", text: "{text}" })
            });

            oSelect.setVisible(true);   // show Select
            oSelect.data("filterField", sKey); // remember which field is being filtered
        },


        /** ==========================
         *   SORT HANDLERS
         ========================== */
        /** ==========================
         *   HELPER: Get current table
         ========================== */
        _getCurrentTable: function () {
            const sKey = this.byId("reportsTab").getSelectedKey();
            switch (sKey) {
                case "leave": return this.byId("leaveReportTable");
                case "timesheet": return this.byId("timesheetReportTable");
                case "project": return this.byId("projectReport");
            }
            return null;
        },
        onFilterConfirm: function (oEvent) {
            const oSelect = oEvent.getSource();
            const oSelectedItem = oEvent.getParameter("selectedItem");
            if (!oSelectedItem) return;

            const sValue = oSelectedItem.getText(); // chosen value
            const sFieldKey = oSelect.data("filterField"); // "name" or "status"

            const sTabKey = this.byId("reportsTab").getSelectedKey();
            let sField = sFieldKey;

            // Map to actual property names per tab
            if (sTabKey === "timesheet") {
                if (sFieldKey === "name") sField = "employeeName";
                else if (sFieldKey === "status") sField = "status";
            } else if (sTabKey === "project") {
                if (sFieldKey === "name") sField = "customer";
                else if (sFieldKey === "status") sField = "status";
            } else if (sTabKey === "leave") {
                if (sFieldKey === "name") sField = "name";
                else if (sFieldKey === "status") sField = "status";
            }

            const oTable = this._getCurrentTable();
            if (!oTable) return;

            const oBinding = oTable.getBinding("items");
            if (oBinding) {
                if (sFieldKey === "all") {
                    oBinding.filter([]); // remove filter if "All" selected
                } else {
                    const oFilter = new sap.ui.model.Filter(sField, sap.ui.model.FilterOperator.EQ, sValue);
                    oBinding.filter([oFilter]);
                }
            }
        },

        onFilterSearch: function (oEvent) {
            const sValue = oEvent.getParameter("value");
            const oBinding = oEvent.getSource().getBinding("items");
            const oFilter = new sap.ui.model.Filter("text", sap.ui.model.FilterOperator.Contains, sValue);
            oBinding.filter([oFilter]);
        },
        // sort
        onSortSelect: function (oEvent) {
            const sKey = oEvent.getParameter("item").getKey(); // newest, last7, lastMonth
            const sTabKey = this.byId("reportsTab").getSelectedKey(); // leave / timesheet / project
            const oTable = this._getCurrentTable(); // helper to find current tab's table
            if (!oTable) return;

            const oBinding = oTable.getBinding("items");

            // 1) Sort by newest
            if (sKey === "newest") {
                // assuming your data has a field 'submittedAt' as a date or timestamp
                const oSorter = new sap.ui.model.Sorter("submittedAt", true); // true = descending
                oBinding.sort(oSorter);
            }

            // 2) Filter last 7 days
            else if (sKey === "last7") {
                const today = new Date();
                const sevenDaysAgo = new Date(today.setDate(today.getDate() - 7));
                const oFilter = new sap.ui.model.Filter("submittedAt", sap.ui.model.FilterOperator.GE, sevenDaysAgo);
                oBinding.filter(oFilter);
            }

            // 3) Filter last 1 month
            else if (sKey === "lastMonth") {
                const today = new Date();
                const oneMonthAgo = new Date(today.setMonth(today.getMonth() - 1));
                const oFilter = new sap.ui.model.Filter("submittedAt", sap.ui.model.FilterOperator.GE, oneMonthAgo);
                oBinding.filter(oFilter);
            }
        },
        loadTable(){
            const sKey=this.byId("reportsTab").getSelectedKey();
              console.log(sKey)
            switch(sKey){
                case "leave":
                    this.downloadLeave();
                  
                    break;
                case "timesheet":
                    this.downloadTime();
                    break;
                case "project":
                     this.downloadProject();
                     break;
            }
        },
        async downloadLeave(){
            const leaveSnap=await firebase.db.collection("LeaveRequests").get();
            const leave=leaveSnap.docs.map(doc=>{
            return {
                ...doc.data(),
                 id: doc.id,
            }
            })
            console.log(leave);
            if(!leave)
                return
            const oModel=new JSONModel({Leave:leave})
            this.getView().setModel("fetchLeave",oModel)
              // Access jsPDF
            const { jsPDF } = window.jspdf;
                // Create PDF
            const doc = new jsPDF();
            doc.setFontSize(16);
            doc.text("Leave  Report", 14, 20);

            // Prepare table data
            const tableData = leave.map(item => [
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
            doc.save("LeaveReport.pdf");
        },
        async downloadTime(){
           const oModel = this.getView().getModel("fetchSheet");
           const timeData = oModel.getProperty("/Timesheet");
            const { jsPDF } = window.jspdf;
                // Create PDF
            const doc = new jsPDF();
            doc.setFontSize(16);
            doc.text("Timesheet  Report", 14, 20);

            // Prepare table data
            const tableData = timeData.map(item => [
                item.employeeName || "",
                item.roleName || "",
                item.projectName || "",
                item.status || "",
                item.submittedAt || "",
                String(item.time?.totalHours || "")
            ]);

            // AutoTable plugin
            doc.autoTable({
                startY: 30,
                head: [['Name', 'Role', 'Project Name', 'Status', 'Submitted At']],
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
            doc.save("TimesheetReport.pdf");
          
        },
        async downloadProject(){
             const oModel = this.getView().getModel("fetchProject");
           const projectData = oModel.getProperty("/Project");
            const { jsPDF } = window.jspdf;
                // Create PDF
            const doc = new jsPDF();
            doc.setFontSize(16);
            doc.text("Project  Report", 14, 20);

            // Prepare table data
            const tableData = projectData.map(item => [
                item.EmployeeName|| "",
                item.team || "",
                item.project || "",
                item.status || "",
                item.deadline || "",
            ]);

            // AutoTable plugin
            doc.autoTable({
                startY: 30,
                head: [['Name', 'Team', 'Project Name', 'Status', 'Deadline']],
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
            doc.save("ProjectReport.pdf");
          

        }

    });
});
