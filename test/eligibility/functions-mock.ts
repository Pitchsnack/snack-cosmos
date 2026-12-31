/** Stand-in for the eligibility review server functions in page tests that are about something else: nothing is under review. */
const none = { control: false, rows: [], byPipeline: {}, listingIds: {} };
export default {
  getControlEligibility: async () => ({ managed: [], on: [], refs: [], summary: {} }),
  setEligibilityReview: async () => ({ changed: true }),
  getEligibilityCriteria: async () => ({ criteria: null, members: [], leadId: null }),
  saveEligibilityCriteria: async () => ({ ok: true }),
  myListingEligibility: async () => ({}),
  checkExpression: async () => ({
    eligible: true,
    checks: [],
    contact: { name: "", role: "", email: "", phone: "" },
    days: 5,
  }),
  submitExpression: async () => ({ id: "", sentAt: "", days: 5 }),
  eligibilityRows: async () => none,
  decideEligibility: async () => ({}),
  eligibilityChat: async () => ({
    title: "",
    sub: "",
    note: "",
    messages: [],
    status: "pending",
    control: false,
  }),
  sendEligibilityMessage: async () => ({ ok: true }),
  eligibilityChats: async () => [],
};
