sap.ui.define(function () {
	"use strict";

	return {
		name: "QUnit test suite for the UI5 Application: sap.employeeapp",
		defaults: {
			page: "ui5://test-resources/sap/employeeapp/Test.qunit.html?testsuite={suite}&test={name}",
			qunit: {
				version: 2
			},
			sinon: {
				version: 1
			},
			ui5: {
				language: "EN",
				theme: "sap_horizon"
			},
			coverage: {
				only: "sap/employeeapp/",
				never: "test-resources/sap/employeeapp/"
			},
			loader: {
				paths: {
					"sap/employeeapp": "../"
				}
			}
		},
		tests: {
			"unit/unitTests": {
				title: "Unit tests for sap.employeeapp"
			},
			"integration/opaTests": {
				title: "Integration tests for sap.employeeapp"
			}
		}
	};
});
