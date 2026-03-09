export interface OperatorUser {
  id: string;
  name: string;
  email: string;
}

export const operatorFixtures: OperatorUser[] = [
  {
    id: "op_alex",
    name: "Alex Rivera",
    email: "alex@rosyops.test",
  },
  {
    id: "op_maya",
    name: "Maya Patel",
    email: "maya@rosyops.test",
  },
  {
    id: "op_jordan",
    name: "Jordan Lee",
    email: "jordan@rosyops.test",
  },
];

export function isKnownOperator(userId: string): boolean {
  return operatorFixtures.some((operator) => operator.id === userId);
}

export function getOperatorName(userId: string | null): string {
  if (!userId) {
    return "Unassigned";
  }

  const operator = operatorFixtures.find((item) => item.id === userId);
  return operator ? operator.name : userId;
}

