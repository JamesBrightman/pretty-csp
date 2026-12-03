---
'@jamesbrightman/pretty-csp': minor
---

Allow `policy.withRuleSet()` to accept an array of rule sets as well as a single rule set. For example, use `basePolicy.withRuleSet([imageCdn, appApi])` or spread reusable collections inside the array. Readonly arrays are supported. The entire update is validated together, including duplicate names and required risk explanations, and the original policy remains unchanged.
