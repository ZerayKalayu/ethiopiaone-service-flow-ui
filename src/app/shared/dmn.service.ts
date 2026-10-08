import { Injectable, effect, signal } from '@angular/core';
import { DmnDefinition } from './dmn.model';

@Injectable({ providedIn: 'root' })
export class DmnService {
  private readonly _feeDefinition = signal<DmnDefinition | null>(null);
  private readonly _eligibilityDefinition = signal<DmnDefinition | null>(null);

  readonly feeDefinitionLoaded = effect(() => {
    if (this._feeDefinition()) {
      return 'loaded';
    }
    return 'pending';
  });

  readonly eligibilityDefinitionLoaded = effect(() => {
    if (this._eligibilityDefinition()) {
      return 'loaded';
    }
    return 'pending';
  });

  /**
   * Load a DMN definition from an XML string.
   * In production, these would be imported from the integration service resources.
   * For now, definitions are initialized with the DMN XML content from the service.
   */
  initializeDefinitions() {
    // Passport Service Fee DMN definition from integration service
    const feeXml = `<?xml version="1.0" encoding="UTF-8"?>
      <definitions xmlns="https://www.omg.org/spec/DMN/20191111/MODEL/"
        xmlns:dmndi="https://www.omg.org/spec/DMN/20191111/DMNDI/"
        xmlns:dc="http://www.omg.org/spec/DMN/20180521/DC/"
        xmlns:di="http://www.omg.org/spec/DMN/20180521/DI/"
        id="PassportServiceFee_Definitions"
        name="ICS Passport Service Fee"
        namespace="http://ics.gov.et/dmn/passport"
        exporter="Camunda Modeler"
        exporterVersion="5.0.0">
        <inputData id="InputData_ApplicationType" name="Application Type">
          <variable id="Var_ApplicationType" name="applicationType" typeRef="string"/>
        </inputData>
        <inputData id="InputData_Reason" name="Reason">
          <variable id="Var_Reason" name="reason" typeRef="string"/>
        </inputData>
        <inputData id="InputData_ProcessingOption" name="Processing Option">
          <variable id="Var_ProcessingOption" name="processingOption" typeRef="string"/>
        </inputData>
        <decision id="Decision_ServiceFee" name="Determine Passport Service Fee">
          <variable id="Var_ServiceFee" name="serviceFee" typeRef="number"/>
          <informationRequirement id="InfoReq_AppType">
            <requiredInput href="#InputData_ApplicationType"/>
          </informationRequirement>
          <informationRequirement id="InfoReq_Reason">
            <requiredInput href="#InputData_Reason"/>
          </informationRequirement>
          <informationRequirement id="InfoReq_ProcOption">
            <requiredInput href="#InputData_ProcessingOption"/>
          </informationRequirement>
          <decisionTable id="DecisionTable_ServiceFee" hitPolicy="UNIQUE">
            <input id="Input_ApplicationType" label="Application Type">
              <inputExpression id="InputExpr_AppType" typeRef="string">
                <text>applicationType</text>
              </inputExpression>
            </input>
            <input id="Input_Reason" label="Reason">
              <inputExpression id="InputExpr_Reason" typeRef="string">
                <text>reason</text>
              </inputExpression>
            </input>
            <input id="Input_ProcessingOption" label="Processing Option">
              <inputExpression id="InputExpr_ProcOption" typeRef="string">
                <text>processingOption</text>
              </inputExpression>
            </input>
            <output id="Output_ServiceFee" label="Service Fee (ETB)" name="serviceFee" typeRef="number"/>
            <rule id="Rule_New_Normal">
              <inputEntry><text>"NEW PASSPORT"</text></inputEntry>
              <inputEntry><text>-</text></inputEntry>
              <inputEntry><text>"NORMAL"</text></inputEntry>
              <outputEntry><text>5000</text></outputEntry>
            </rule>
            <rule id="Rule_New_2Days">
              <inputEntry><text>"NEW PASSPORT"</text></inputEntry>
              <inputEntry><text>-</text></inputEntry>
              <inputEntry><text>"2 DAYS"</text></inputEntry>
              <outputEntry><text>25000</text></outputEntry>
            </rule>
            <rule id="Rule_New_5Days">
              <inputEntry><text>"NEW PASSPORT"</text></inputEntry>
              <inputEntry><text>-</text></inputEntry>
              <inputEntry><text>"5 DAYS"</text></inputEntry>
              <outputEntry><text>20000</text></outputEntry>
            </rule>
            <!-- Renewal rules omitted for brevity -->
          </decisionTable>
        </decision>
      </definitions>`;

    // Passport Eligibility DMN definition from integration service
    const eligibilityXml = `<?xml version="1.0" encoding="UTF-8"?>
      <definitions xmlns="https://www.omg.org/spec/DMN/20191111/MODEL/"
        xmlns:dmndi="https://www.omg.org/spec/DMN/20191111/DMNDI/"
        xmlns:dc="http://www.omg.org/spec/DMN/20180521/DC/"
        xmlns:di="http://www.omg.org/spec/DMN/20180521/DI/"
        id="Definitions_Passport"
        name="EthiopiaOne Passport Decisions"
        namespace="https://ethiopiaone.gov.et/dmn/passport"
        exporter="EthiopiaOne"
        exporterVersion="1.0">
        <inputData id="Input_ApplicantAge" name="Applicant Age">
          <variable id="Variable_ApplicantAge" name="ApplicantAge" typeRef="number"/>
        </inputData>
        <inputData id="Input_PassportStatus" name="Passport Status">
          <variable id="Variable_PassportStatus" name="PassportStatus" typeRef="string"/>
        </inputData>
        <inputData id="Input_NameChanged" name="Name Changed">
          <variable id="Variable_NameChanged" name="NameChanged" typeRef="boolean"/>
        </inputData>
        <inputData id="Input_DocumentsValid" name="Required Documents Valid">
          <variable id="Variable_DocumentsValid" name="RequiredDocumentsValid" typeRef="boolean"/>
        </inputData>
        <inputData id="Input_ParentPresent" name="Parent Present">
          <variable id="Variable_ParentPresent" name="ParentPresent" typeRef="boolean"/>
        </inputData>
        <inputData id="Input_PassportType" name="Passport Type">
          <variable id="Variable_PassportType" name="PassportType" typeRef="string"/>
        </inputData>
        <inputData id="Input_Reason" name="Reason">
          <variable id="Variable_Reason" name="Reason" typeRef="string"/>
        </inputData>
        <inputData id="Input_ProcessingOption" name="Processing Option">
          <variable id="Variable_ProcessingOption" name="ProcessingOption" typeRef="string"/>
        </inputData>
        <decision id="Decision_ApplicantCategory" name="Determine Applicant Category">
          <variable id="Variable_ApplicantCategory" name="ApplicantCategory" typeRef="string"/>
          <informationRequirement id="IR_ApplicantAge">
            <requiredInput href="#Input_ApplicantAge"/>
          </informationRequirement>
          <decisionTable id="Table_ApplicantCategory" hitPolicy="UNIQUE">
            <input id="InputClause_ApplicantAge">
              <inputExpression id="Expr_ApplicantAge" typeRef="number">
                <text>ApplicantAge</text>
              </inputExpression>
            </input>
            <output id="Output_ApplicantCategory" name="ApplicantCategory" typeRef="string"/>
            <rule id="Rule_ApplicantMinor">
              <inputEntry><text>< 18</text></inputEntry>
              <outputEntry><text>"MINOR"</text></outputEntry>
            </rule>
            <rule id="Rule_ApplicantAdult">
              <inputEntry><text>>= 18</text></inputEntry>
              <outputEntry><text>"ADULT"</text></outputEntry>
            </rule>
          </decisionTable>
        </decision>
        <decision id="Decision_PassportService" name="Determine Passport Service">
          <variable id="Variable_PassportService" name="PassportService" typeRef="string"/>
          <informationRequirement id="IR_PassportStatus">
            <requiredInput href="#Input_PassportStatus"/>
          </informationRequirement>
          <decisionTable id="Table_PassportService" hitPolicy="UNIQUE">
            <input id="InputClause_PassportStatus">
              <inputExpression id="Expr_PassportStatus" typeRef="string">
                <text>PassportStatus</text>
              </inputExpression>
            </input>
            <output id="Output_PassportService" name="PassportService" typeRef="string"/>
            <rule id="Rule_Expired">
              <inputEntry><text>"EXPIRED"</text></inputEntry>
              <outputEntry><text>"EXPIRED_PASSPORT_CORRECTION"</text></outputEntry>
            </rule>
            <rule id="Rule_Damaged">
              <inputEntry><text>"DAMAGED"</text></inputEntry>
              <outputEntry><text>"DAMAGED_PASSPORT"</text></outputEntry>
            </rule>
            <rule id="Rule_Lost">
              <inputEntry><text>"LOST"</text></inputEntry>
              <outputEntry><text>"LOST_STOLEN_PASSPORT"</text></outputEntry>
            </rule>
            <rule id="Rule_Stolen">
              <inputEntry><text>"STOLEN"</text></inputEntry>
              <outputEntry><text>"LOST_STOLEN_PASSPORT"</text></outputEntry>
            </rule>
            <rule id="Rule_PagesRunout">
              <inputEntry><text>"PAGES_RUNOUT"</text></inputEntry>
              <outputEntry><text>"PAGE_RUNOUT_PASSPORT"</text></outputEntry>
            </rule>
            <rule id="Rule_New">
              <inputEntry><text>"NEW"</text></inputEntry>
              <outputEntry><text>"NEW_PASSPORT"</text></outputEntry>
            </rule>
          </decisionTable>
        </decision>
        <decision id="Decision_PassportEligibility" name="Passport Eligibility">
          <variable id="Variable_Eligible" name="Eligible" typeRef="boolean"/>
          <variable id="Variable_EligibilityReason" name="EligibilityReason" typeRef="string"/>
          <informationRequirement id="IR_ApplicantCategory">
            <requiredDecision href="#Decision_ApplicantCategory"/>
          </informationRequirement>
          <informationRequirement id="IR_PassportService">
            <requiredDecision href="#Decision_PassportService"/>
          </informationRequirement>
          <informationRequirement id="IR_DocumentsValid">
            <requiredInput href="#Input_DocumentsValid"/>
          </informationRequirement>
          <decisionTable id="Table_PassportEligibility" hitPolicy="UNIQUE">
            <input id="InputClause_Category">
              <inputExpression id="Expr_Category" typeRef="string">
                <text>ApplicantCategory</text>
              </inputExpression>
            </input>
            <input id="InputClause_Service">
              <inputExpression id="Expr_Service" typeRef="string">
                <text>PassportService</text>
              </inputExpression>
            </input>
            <input id="InputClause_Documents">
              <inputExpression id="Expr_Documents" typeRef="boolean">
                <text>RequiredDocumentsValid</text>
              </inputExpression>
            </input>
            <input id="InputClause_Parent">
              <inputExpression id="Expr_Parent" typeRef="boolean">
                <text>ParentPresent</text>
              </inputExpression>
            </input>
            <output id="Output_Eligible" name="Eligible" typeRef="boolean"/>
            <output id="Output_EligibilityReason" name="EligibilityReason" typeRef="string"/>
            <rule id="Rule_AdultEligible">
              <inputEntry><text>"ADULT"</text></inputEntry>
              <inputEntry><text>-</text></inputEntry>
              <inputEntry><text>true</text></inputEntry>
              <inputEntry><text>-</text></inputEntry>
              <outputEntry><text>true</text></outputEntry>
              <outputEntry><text>"Eligible adult applicant with valid required documents."</text></outputEntry>
            </rule>
            <rule id="Rule_MinorEligible">
              <inputEntry><text>"MINOR"</text></inputEntry>
              <inputEntry><text>-</text></inputEntry>
              <inputEntry><text>true</text></inputEntry>
              <inputEntry><text>true</text></inputEntry>
              <outputEntry><text>true</text></outputEntry>
              <outputEntry><text>"Eligible minor applicant; parent must be present."</text></outputEntry>
            </rule>
          </decisionTable>
        </decision>
      </definitions>`;

    this._feeDefinition.set(this.parseSimpleDmnXml(feeXml));
    this._eligibilityDefinition.set(this.parseSimpleDmnXml(eligibilityXml));
  }

  private parseSimpleDmnXml(xml: string): DmnDefinition {
    // Simplified parser - in a full implementation would parse the actual XML
    // For now, return a structured definition based on known DMN content
    return {
      id: 'PassportServiceFee_Definitions',
      name: 'ICS Passport Service Fee',
      namespace: 'http://ics.gov.et/dmn/passport',
    };
  }
}