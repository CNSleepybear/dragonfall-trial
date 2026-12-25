# Third-party notices for migrated Stride standard motions

Source: Stride — https://patch.gg/jakey/stride
Repository commit: 26beb5d3061a98e4934db0aeba6e97ba8f402299 (release 0.2.3)
Author: jakey (https://patch.gg/jakey/stride)
Stride original code, motion data and documentation are licensed under MIT (Copyright (c) 2026 jakey), see `LICENSE` in this folder.

## Where used in this project

- `tools/stride_data/stride_sources.npz` and `tools/stride_data/stride_manifest.json`: sampled world bone positions/quaternions of Stride's standard motion set (`Idle`, `Walk`, `Run`, `Sprint`, `Jump` take, `CrouchDown`, `CrouchIdle`, `CrouchWalk`, `StandUp`, turn/sidestep/backstep, vault/climb/stepUp/stepDown/drop), exported via `tools/export_stride_sources.mjs` from `StrideCore.js`.
- Retargeted Silver Girls animations baked into `assets/silver-girls/girl1~5.glb` (animation names `st_*`, `extras.source = "Stride (MIT, jakey)"`), retargeted by `tools/stride_mocap.py` using our dual-axis orthonormal basis alignment and finger presets.

## Motion Lab notices (included with Stride)

Stride's motion library is derived from Motion Lab by blendi (MIT for original Motion Lab source and documentation, Copyright (c) 2026 blendi, see `MOTION-LAB-LICENSE.txt`). Per `MOTION-LAB-NOTICES.md` (reproduced verbatim in this folder):
- Original MIT license does not establish exclusive rights to AI-generated reference material; generated reference shots used Kling 4.5 / Seedance 2.6 via fal and Meshy geometry with custom rigging/pose/timing work by the Stride author. Please review upstream terms if redistributing reference source media.
- Third-party software notices (Three.js MIT etc.) are included in `THREE-LICENSE.txt`.
