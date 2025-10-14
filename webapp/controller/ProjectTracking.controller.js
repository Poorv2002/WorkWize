sap .ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",
  "sap/m/MessageToast",
  "sap/employeeapp/firebaseConfig"
],function (Controller,JSONModel,MessageToast,FirebaseConfig){
    "use strict"
    return Controller.extend("sap.employeeapp.controller.ProjectTracking", {
  onInit() {
    this.oModel = new JSONModel({ teams: [], selectedTeam: null });
    this.getView().setModel(this.oModel, "Team");
    this.fetchAllTeams();      // fill the master list
  },

  /* --- A. Load every team (master list / table) --- */
  fetchAllTeams: async function () {
    try {
      const snap = await FirebaseConfig.db.collection("TeamProjectsTracking").get();

      const teams = snap.docs.map(doc => {
        const data = doc.data();
        console.log("Current projects for", data.team, data.currentProjects);
        return {
          id: doc.id,                        // 👈 keep id for navigation
          team: data.team,
          currentProjects: data.currentProjects || [],
          completedProjects: data.completedProjects || [],
          pendingProjects: data.pendingProjects || [],
          nextDeliverable: data.nextDeliverable || "-"
        };
      });

      this.oModel.setProperty("/teams", teams);
      console.log(teams)
    } catch (e) {
      console.error("Error fetching teams:", e);
    }
  },

  /* --- B. Load one team by ID --- */
  fetchTeamById: async function (teamId) {
    try {
      const doc = await FirebaseConfig.db.collection("TeamProjectsTracking").doc(teamId).get();
      if (!doc.exists) {
        MessageToast.show(`No data for team "${teamId}"`);
        return;
      }

      this.oModel.setProperty("/selectedTeam", doc.data());
    } catch (e) {
      console.error("Error fetching team:", e);
    }
  },

  /* --- Row press on the table / list --- */
  // onTeamPress: function (oEvent) {
  //   const ctx = oEvent.getSource().getBindingContext("Team");
  //   const teamId = ctx. getProperty("id");
  //   // 1) Either load a detail panel in the same view
  //   this.fetchTeamById(teamId);
  //   // 2) Or navigate: this.getOwnerComponent().getRouter().navTo("TeamDetail", { teamId });
  // },
  onAssignProject: function(oEvent) {
    const ctx = oEvent.getSource().getBindingContext("Team");
    const selectedTeam = ctx.getObject(); // Entire team object
    this.oModel.setProperty("/selectedTeam", selectedTeam);
  
    if (!this._oAssignDialog) {
      this._oAssignDialog = sap.ui.xmlfragment("sap.employeeapp.view.fragments.AssignProject", this);
      this.getView().addDependent(this._oAssignDialog);
    }
    this._oAssignDialog.open();
  },
  

  onConfirmAssignProject:async function(){
    const selectedTeam = this.getView().getModel("Team").getProperty("/selectedTeam"); 
    const statusKey = sap.ui.core.Fragment.byId("sap.employeeapp.view.fragments.AssignProject", "statusSelect").getSelectedKey();
const deliverableDate = sap.ui.core.Fragment.byId("sap.employeeapp.view.fragments.AssignProject", "deliverableDate").getDateValue();

    if( !statusKey ||!selectedTeam.id || !deliverableDate){

       MessageToast.show("Please enter valid details ")
    }
    const updatedProjects = [...selectedTeam[statusKey]];

    try{
      await FirebaseConfig.db.collection("TeamProjectsTracking").doc(selectedTeam.id).update({
        [statusKey]:updatedProjects,
        nextDeliverable: deliverableDate.toISOString().split("T")[0]
      })
      MessageToast.show("Project assigned & deliverable updated!");
      this._oAssignDialog.close();
      this.fetchAllTeams(); // Refresh
    }catch(e){
      console.error("Error assigning project:", e);
    MessageToast.show("Error occurred.");
    }

  },
  onCloseDialog: function() {
    if (this._oAssignDialog) {
      this._oAssignDialog.close();
    }
  }
})
})


