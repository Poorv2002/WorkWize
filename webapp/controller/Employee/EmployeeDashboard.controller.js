// 🔧 Updated Controller with Donut Chart for Project Status
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/employeeapp/firebaseConfig",
    "sap/m/MessageToast",
    "sap/viz/ui5/data/FlattenedDataset",
    "sap/viz/ui5/controls/common/feeds/FeedItem",
    "sap/viz/library"
], function (
    Controller, JSONModel, FirebaseConfig, MessageToast,
    FlattenedDataset, FeedItem
) {
    "use strict";

    return Controller.extend("sap.employeeapp.controller.Employee.EmployeeDashboard", {

        onInit: function () {
            const oModel = new JSONModel({
                CompanyFacts: [],
                ProjectStats: [],
                busy: true
            });
            this.getView().setModel(oModel, "Dashboard");
            this._loadData();
        },

        _loadData: function () {
            Promise.all([
                this._loadCompanyFacts(),
                this.updateCompanyFactsFromEmployees(),
                this._loadProjectStats()
            ])
                .then(() => {
                    this.getView().getModel("Dashboard").setProperty("/busy", false);
                })
                .catch((oError) => {
                    console.error("Error loading data:", oError);
                    MessageToast.show("Error loading dashboard data");
                });
        },

        _loadCompanyFacts: async function () {
            try {
                FirebaseConfig.db.collection("CompanyFacts").onSnapshot((companySnapshot) => {
                    const companyFacts = companySnapshot.docs.map(doc => doc.data());
                    this.getView().getModel("Dashboard").setProperty("/CompanyFacts", companyFacts);
                    this._setupEmployeeChart();
                })
                // const companyFacts = companySnapshot.docs.map(doc => doc.data());
            } catch (error) {
                console.error("Failed to load CompanyFacts:", error);
            }
        },

        updateCompanyFactsFromEmployees: async function () {
            try {
                const employeeSnapshot = await FirebaseConfig.db.collection("employees").get();
                const branchMap = {};

                employeeSnapshot.forEach(doc => {
                    const data = doc.data();
                    const branch = data.branch || "Unassigned";
                    branchMap[branch] = (branchMap[branch] || 0) + 1;
                });

                const batch = FirebaseConfig.db.batch();
                const factsRef = FirebaseConfig.db.collection("CompanyFacts");

                Object.entries(branchMap).forEach(([branch, count]) => {
                    const docRef = factsRef.doc(branch);
                    batch.set(docRef, { branch, count }, { merge: true });
                });

                await batch.commit();
                console.log(" CompanyFacts updated");
            } catch (error) {
                console.error(" Failed to update CompanyFacts:", error);
            }
        },
        _loadProjectStats: async function () {
            try {
                FirebaseConfig.db.collection("Project")
                    .onSnapshot((projectSnapshot) => {
                        const statusMap = {};

                        projectSnapshot.forEach(doc => {
                            const status = (doc.data().status || "Unknown").toLowerCase();
                            statusMap[status] = (statusMap[status] || 0) + 1;
                        });

                        const chartData = Object.entries(statusMap).map(([status, count]) => ({
                            status: status.charAt(0).toUpperCase() + status.slice(1),
                            count
                        }));

                        this.getView().getModel("Dashboard").setProperty("/ProjectStats", chartData);
                        this._setupProjectChart();
                    });
            } catch (error) {
                console.error(" Failed to load ProjectStats:", error);
            }
        },
        _setupEmployeeChart: function () {
            const oChart = this.byId("employeeChart");
            if (!oChart) return;

            const oDataset = new FlattenedDataset({
                data: { path: "Dashboard>/CompanyFacts" },
                dimensions: [{ name: "Branch", value: "{Dashboard>branch}" }],
                measures: [{ name: "Employees", value: "{Dashboard>count}" }]
            });

            oChart.setDataset(oDataset);
            oChart.removeAllFeeds();

            oChart.addFeed(new FeedItem({ uid: "valueAxis", type: "Measure", values: ["Employees"] }));
            oChart.addFeed(new FeedItem({ uid: "categoryAxis", type: "Dimension", values: ["Branch"] }));

            oChart.setVizProperties({
                title: { visible: true, text: "Employee Count by Branch" },
                plotArea: { dataLabel: { visible: true } }
            });
        },

        _setupProjectChart: function () {
            const oChart = this.byId("projectChart");
            if (!oChart) return;

            const oDataset = new FlattenedDataset({
                data: { path: "Dashboard>/ProjectStats" },
                dimensions: [{ name: "Status", value: "{Dashboard>status}" }],
                measures: [{ name: "Projects", value: "{Dashboard>count}" }]
            });

            oChart.setDataset(oDataset);
            oChart.removeAllFeeds();

            oChart.addFeed(new FeedItem({ uid: "size", type: "Measure", values: ["Projects"] }));
            oChart.addFeed(new FeedItem({ uid: "color", type: "Dimension", values: ["Status"] }));

            oChart.setVizType("donut");
            oChart.setVizProperties({
                title: { visible: true, text: "Project Status Distribution" },
                legend: { visible: true },
                plotArea: { dataLabel: { visible: true } }
            });
        }
    });
});


