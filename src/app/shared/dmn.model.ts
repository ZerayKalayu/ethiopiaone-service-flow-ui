export interface DmnDefinition {
  id: string;
  name: string;
  namespace: string;
  inputData?: Array<{ id: string; name: string; variable: { id: string; name: string; typeRef: string } }>;
  decision?: Array<{
    id: string;
    name: string;
    variable: { id: string; name: string; typeRef: string };
    decisionTable: {
      id: string;
      input: Array<{ id: string; typeRef: string; inputExpression?: { text: string } }>;
      rule: Array<{
        id: string;
        inputEntry: Array<{ [key: string]: string }>;
        outputEntry: Array<{ text: string }>;
      }>;
    };
  }>;
  dmndi?: any;
}