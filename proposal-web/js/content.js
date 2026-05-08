import { proposalMeta } from "./content/meta.js";
import { sectionGroupOne } from "./content/sections-1.js";
import { sectionGroupTwo } from "./content/sections-2.js";
import { sectionGroupThree } from "./content/sections-3.js";

export const proposal = {
  ...proposalMeta,
  sections: [...sectionGroupOne, ...sectionGroupTwo, ...sectionGroupThree]
};
