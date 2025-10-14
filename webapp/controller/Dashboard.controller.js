sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/employeeapp/firebaseConfig",
	"sap/employeeapp/model/formatter",
	"sap/m/MessageToast"
], function (Controller, JSONModel, firebase, formatter,) {
	"use strict";

	return Controller.extend("sap.employeeapp.controller.Dashboard", {
		formatter: formatter,

		onInit: function () {
			this._loadDashboardData();
		},

		_loadDashboardData: function () {
			const that = this;

			// Employees snapshot
			firebase.db.collection("employees").onSnapshot(employeesSnap => {
				firebase.db.collection("Project").onSnapshot(projectsSnap => {
					firebase.db.collection("LeaveRequests").onSnapshot(leaveSnap => {

						// Dashboard summary
						const dashboard = {
							totalEmployees: employeesSnap.size,
							projectsDelivered: projectsSnap.size,
							customerCount: leaveSnap.size,
							leaveCount: leaveSnap.size,
							newProductReleases: 12 // example static
						};
						that.getView().setModel(new JSONModel(dashboard), "dashboard");

						// Performance data
						const perfScores = {};
						const deliveryStatus = { completed: 0, pending: 0, active: 0, rejected: 0 };

						projectsSnap.docs.forEach(doc => {
							const proj = doc.data();
							const empName = proj.customer || "Unknown";
							const status = proj.status ? proj.status.toLowerCase() : "pending";

							if (!perfScores[empName]) perfScores[empName] = 0;

							if (status === "completed" || status === "delivered") {
								perfScores[empName] += 20;
								deliveryStatus.completed++;
							} else if (status === "pending") {
								perfScores[empName] += 10;
								deliveryStatus.pending++;
							} else if (status === "active") {
								perfScores[empName] += 15;
								deliveryStatus.active++;
							} else if (status === "rejected") {
								perfScores[empName] += 5;
								deliveryStatus.rejected++;
							} else {
								deliveryStatus.active++;
							}
						});

						const perfData = Object.keys(perfScores).map(name => ({
							name,
							score: perfScores[name]
						}));
						that.getView().setModel(new JSONModel({ Performance: perfData }), "performance");

						// Delivery pie chart
						const delivery = [
							{ status: "Completed", count: deliveryStatus.completed },
							{ status: "Active", count: deliveryStatus.active },
							{ status: "Pending", count: deliveryStatus.pending },
							{ status: "Rejected", count: deliveryStatus.rejected }
						];
						that.getView().setModel(new JSONModel({ Delivery: delivery }), "delivery");

						// Activities
						const activities = [];
						const now = new Date();
						const dd = String(now.getDate()).padStart(2, "0");
						const mm = String(now.getMonth() + 1).padStart(2, "0");
						const yy = String(now.getFullYear()).slice(-2);
						const today = `${dd}-${mm}-${yy}`;

						// Timesheets snapshot
						firebase.db.collection("Timesheet").onSnapshot(timesheetsSnap => {
							timesheetsSnap.docs.forEach(doc => {
								const t = doc.data();
								if (t.submittedAt === today) {
									activities.push({
										name: t.employeeName || "Unknown",
										action: `Submitted Timesheet (${t.time?.totalHours || 0} hrs)`,
										time: today,
									});
								}
							});

							// Leave requests snapshot
							// Leave requests snapshot
							// ✅ Show only today's leave submissions
							leaveSnap.docs.forEach(doc => {
								const l = doc.data();
								const submittedDate = l.submittedAt || "";

								if (submittedDate === today) {
									activities.push({
										name: l.name || "Unknown",
										action: `Requested ${l.type || ""} Leave`,
										time: submittedDate,
									});
								}
							});
							if (activities.length === 0) {
								activities.push({
									name: "System",
									action: "No employee activity today",
									time: "",
								});
							}
							that.getView().setModel(new JSONModel({ Activities: activities }), "activities");

							// All leave requests model
							const leaves = leaveSnap.docs.map(doc => ({
								...doc.data()
							}));
							that.getView().setModel(new JSONModel({ LeaveRequests: leaves }), "leaveRequests");
						});
					});
				});
			});
		}
	});
});

