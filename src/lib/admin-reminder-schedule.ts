export function adminReminderSchedule(eventDate: string, subscriptionId: string, history: { subscription_id: string; kind: string }[], today: string) {
 return ([10,3] as const).flatMap(days => {
  const date=new Date(`${eventDate}T12:00:00Z`);date.setUTCDate(date.getUTCDate()-days);
  const due=date.toISOString().slice(0,10);const kind=`${days}d`;
  return due<today||history.some(h=>h.subscription_id===subscriptionId&&h.kind===kind)?[]:[{date:due,kind}];
 });
}
