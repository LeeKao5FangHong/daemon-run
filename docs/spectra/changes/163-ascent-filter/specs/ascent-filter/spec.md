## Purpose

Define how cumulative ascent and descent are derived from GPS and GPX altitude samples, so that GPS altitude noise does not accumulate into large climbs on flat routes (FR-REC-25).

## ADDED Requirements

### Requirement: Cumulative ascent and descent ignore altitude changes below the ascent threshold

For web GPS recordings and GPX imports, the backend SHALL compute an activity's `ascentM` and `descentM` and each segment's `ascentM` with the reference-altitude rule (FR-REC-25): when an altitude is below the ascent reference, the ascent reference SHALL move to it; when an altitude is at least the ascent threshold above the ascent reference, the difference SHALL be added to `ascentM` and the ascent reference SHALL move to it. Descent SHALL use the mirrored rule with its own reference. The ascent threshold SHALL be the ParamSet value `ascentStepM` (10 m in version `2026-12-19.1`); a ParamSet without `ascentStepM` SHALL use 0, which reproduces the point-by-point sum (NFR-REC-02). Points excluded for poor accuracy SHALL NOT take part, and both references SHALL restart at the first point after a pause or a signal gap. The live recording screen SHALL apply the same 10 m threshold to the ascent it shows (FR-REC-08, FR-REC-25). Manually entered ascent SHALL be stored as entered.

#### Scenario: AC-REC-29 flat track with altitude jitter has no ascent

- **WHEN** a GPS track on flat ground whose altitude jumps up and down between 100 m and 108 m is uploaded and computed
- **THEN** the activity's `ascentM` and `descentM` are both 0

##### Example: jitter stays below the threshold

| Altitudes (m) | ascentM | descentM |
| --- | --- | --- |
| 100, 108, 101, 107, 100, 108, 102, 100 | 0 | 0 |

#### Scenario: AC-REC-30 steady climb counts the full altitude difference

- **WHEN** a GPS track whose altitude rises 1 m per point from 100 m to 160 m is uploaded and computed
- **THEN** the activity's `ascentM` is 60 and `descentM` is 0

##### Example: climb in 1 m steps

| Altitudes (m) | ascentM | descentM |
| --- | --- | --- |
| 100, 101, 102, …, 160 | 60 | 0 |
