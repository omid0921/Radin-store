import { calculateServiceFinancials } from "./service-payments.js";

export function calculateCustomerServiceBalance(services = []) {
  let customerTotal = 0n;
  let paidTotal = 0n;
  let balanceTotal = 0n;

  const items = services.map(service => {
    const f = calculateServiceFinancials({
      parts: service.parts || [],
      costs: service.costs || [],
      payments: service.payments || [],
      warrantyCovered: service.warrantyCovered === true
    });

    customerTotal += f.customerTotal;
    paidTotal += f.paidTotal;
    balanceTotal += f.balance;

    return {
      id: service.id,
      caseNumber: service.caseNumber,
      title: service.title,
      status: service.status,
      createdAt: service.createdAt,
      customerTotal: f.customerTotal.toString(),
      paidTotal: f.paidTotal.toString(),
      balance: f.balance.toString(),
      warrantyCovered: service.warrantyCovered === true
    };
  });

  return {
    caseCount: items.length,
    customerTotal: customerTotal.toString(),
    paidTotal: paidTotal.toString(),
    balance: balanceTotal.toString(),
    items
  };
}
