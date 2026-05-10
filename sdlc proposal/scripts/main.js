import { proposalPages } from "./data/proposal.js";
import { renderProposal } from "./render.js";

const target = document.querySelector("#proposal");
const printButton = document.querySelector("#printProposal");

renderProposal(target, proposalPages);

printButton?.addEventListener("click", () => {
  window.print();
});
