(() => {
  const home = document.getElementById("radinPartnershipHome");
  const cashPage = document.getElementById("radinPartnershipCashPage");
  const creditPage = document.getElementById("radinPartnershipCreditPage");
  if (!home || !cashPage || !creditPage) return;

  const showPage = page => {
    home.classList.toggle("hidden", page !== "home");
    cashPage.classList.toggle("hidden", page !== "cash");
    creditPage.classList.toggle("hidden", page !== "credit");
    document.getElementById("radinPartnership")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  document.querySelectorAll("[data-partnership-page]").forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.partnershipPage === "credit" ? "credit" : "cash");
    });
  });

  document.querySelectorAll("[data-partnership-back]").forEach(button => {
    button.addEventListener("click", () => showPage("home"));
  });

  document.querySelectorAll("[data-partnership-apply]").forEach(button => {
    button.addEventListener("click", async () => {
      const type = button.dataset.partnershipApply === "CREDIT" ? "CREDIT" : "CASH";
      if (window.RadinCustomerAuth?.openWholesaleApplication) {
        await window.RadinCustomerAuth.openWholesaleApplication(type);
      } else {
        window.RadinCustomerAuth?.openAccount?.();
      }
    });
  });
})();
