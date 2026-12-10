# Research brief: assumptions under technical decisions

## The problem

Every technical decision rests on things the team believes: "traffic stays under
500 requests a second", "the vendor keeps the free tier", "one region is enough".
Decision records store the choice. The beliefs under it are often left implicit,
so when one stops being true nobody knows which decisions to reopen.

It gets worse with chains. If decision B was made because of decision A, and the
assumption under A breaks, then B is in doubt too, although nothing in B mentions
that assumption.

## What the sources say

| Finding | Source |
|---|---|
| In a survey of 112 practitioners in China, only a few had identified and recorded architectural assumptions. Lack of approaches and tools was the main obstacle. | [Yang, Liang and Avgeriou, 2016](https://research.rug.nl/en/publications/a-survey-on-software-architectural-assumptions/) |
| A study with 24 architects describes assumptions as dependent on context and changing over time, so a valid one can become invalid. | [ECSA 2017](https://research.chalmers.se/publication/252320) |
| Microsoft's guidance warns that a decision record without its justification loses value as circumstances change. | [Azure Well-Architected](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record) |
| The Ariane 5 Flight 501 inquiry found that the reason for leaving some variables unprotected was not referenced in the source code, and recommended identifying all implicit assumptions. | [Inquiry report](https://people.eecs.berkeley.edu/~demmel/ma221_Fall04/ariane5rep.html) |
| RAND's Assumption-Based Planning gives the vocabulary: *load-bearing* assumptions, *vulnerable* assumptions, and *signposts* that warn when one is failing. | [Dewar, book excerpt](https://assets.cambridge.org/97805218/06534/excerpt/9780521806534_excerpt.pdf) |

The two academic papers were read at abstract level only.

## What already exists

| Tool | What it does | What was not found in it |
|---|---|---|
| [Log4brains](https://github.com/thomvaill/log4brains/), adr-tools | Store decision records and mark them superseded | Tracking of assumptions |
| [Taskade Assumptions Tracker](https://www.taskade.com/app/assumptions-tracker-ym5938iqfhfvc6um) | Lists the decisions linked to a failed assumption | Following the failure through decisions that depend on other decisions |

So assumption tracking is **not new**. The part this project concentrates on is
following one broken assumption through a chain of dependent decisions and
showing the path. No developer tool doing that turned up in this search, which
was short and does not prove that none exists.

## What this means for the design

| Idea | Feature |
|---|---|
| Load-bearing | Assumptions are ranked by how many decisions they hold up, directly or through a chain |
| Vulnerable | Each assumption has a confidence level |
| Signpost | Each assumption must say what would show that it has failed |
| Assumptions change over time | Each one has a review date and a history of checks |
| Hidden knock-on effects | The impact view lists every affected decision and the path to it |
