# Credits
Crowd Guess code and design are original to this project.

## Questions and answer counts
From the ProtoQA dataset by Michael Boratko, Xiang Lorraine Li, Rajarshi Das, Tim O'Gorman, Dan Le and Andrew McCallum
(UMass Amherst IESL), https://github.com/iesl/protoqa-data, licensed under Creative Commons Attribution 4.0
International (CC BY 4.0, full text in PROTOQA-LICENSE.txt, https://creativecommons.org/licenses/by/4.0/).

Changes made: questions taken from data/dev/dev.crowdsourced.jsonl and data/dev/dev.scraped.jsonl (the test file has no
answers); questions or answers touching topics unsuitable for school were removed with a word filter, as were questions
with fewer than four answer groups; casing was normalised; each question keeps its top eight answer groups with counts
and up to a dozen alternative spellings. 528 questions remain, in questions.js.
