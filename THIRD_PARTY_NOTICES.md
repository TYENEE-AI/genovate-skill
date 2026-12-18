# Genovate v0.9.4 · Source notices

The locally extracted helpers and numerical ports are listed in references/upstream-map.json. kit/vendor/teardown/curves.mjs retains keyed interpolation and direction sampling. kit/vendor/anatomy/field.mjs includes analytic distances and bounds with a local vector adapter. kit/vendor/machine-skill/pink.mjs extracts the image diagnostic. kit/vendor/anymachine/path.mjs ports rounded profiles, resampling, chain fitting and joint weighting without Blender.

The following repositories were inspected at the pinned revisions below. No upstream models, images, fonts or executable runtimes are bundled. Changes are local implementations for Three.js and CPU previews.

## [elvarofficial/teardown](https://github.com/elvarofficial/teardown/tree/a91262ac1109051e014662d42ecb0b7bc1f113b1)

The two-circle construction in sims/strandbeest-shared/jansen.js was adapted in kit/motion.mjs with branch continuity, tangency and unreachable-state checks. The timing and inspection interactions in sims/kit/director.js and sims/strandbeest-shared/live.js informed kit/viewer/inspect.mjs. The offline renderer and the drawings are local implementations.

sims/strandbeest-shared/live.js informed the time-ordered trajectory display in kit/choice-page.mjs. The chart is an independent implementation.

MIT License

Copyright (c) 2026 elvarofficial
Copyright (c) 2026 whaleyxbt

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

The v0.9 channel model and cutaway UI are independent implementations. Related design references include anatomy references/motion.md (reduced motion and interruption), machine-skill kit/lab-kit.js (section fallback and grouped controls), and AnyMachine's normalized action approach. No upstream demonstration meshes are included.

## [wheresryan22/anatomy](https://github.com/wheresryan22/anatomy/tree/1482e8469b0a9e0d8cc18ea2740a01423d29ae80)

kit/audit.mjs padded box predicate adapted in kit/framing.mjs. Footprints use the local depth raster.

MIT License

Copyright (c) 2026 Ryan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## [AirsupHQ/machine-skill](https://github.com/AirsupHQ/machine-skill/tree/e0bd066ac5beaf48512935de2fc0f0e55636853a)

kit/lab-kit.js directional finish recipes adapted for scalar CPU sampling in kit/finishing.mjs.

MIT License

Copyright (c) 2026 Air Supply Technologies Inc. (Airsup)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## [apekshik/anymachine](https://github.com/apekshik/anymachine/tree/d7b9bbdba880cad7ea654f561956b08ac1252d23)

hardsurface/rig2_blender/kit/lighting/_shared/lkit.py tube bend construction ported to Three.js in kit/finishing.mjs.

MIT License

Copyright (c) 2026 Apekshik Panigrahi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


The viewer and build tools also use machine-skill integration helpers, Teardown director time lookup, Anatomy projection and SVG helpers and a local JavaScript port of AnyMachine bidirectional point error in model units. Exact extracted ranges and adaptation status are recorded in references/upstream-map.json.


## Local additions in 0.9.3

kit/vendor/machine-skill/rotary.mjs extracts lathe, shell and blade with corrected downstream topology. kit/vendor/anatomy/traced.mjs adapts the radius callback and subdivision test. The timing, sample ordering, separated transforms and two-circle math in kit/shared/separation.mjs, kit/inspection/samples.mjs and kit/shared/dynamics.mjs adapt the repositories credited above. The local CPU projection code uses independent meshes and math. See references/upstream-map.json for source digests and tests.

## Local additions in 0.9.4

Profile sleeves build on the credited AnyMachine profile port. Response envelopes reuse the credited easing functions. Local section alignment, selective release paths, image comparison and trait previews are Genovate code. No additional third-party runtime was introduced.

## 0.9.5 additions

The MIT notices above also cover machine-skill gear, pipe, bolts and spring (modified end caps), Teardown Jansen linkage (evaluation fixture only), AnyMachine numerical spider gait (coordinate conversion and moving stance frame), and Anatomy projection and staged sampling adaptations. See references/upstream-map.json for source locations and pinned revisions. No DCC runtime or upstream demo meshes are included.

## 1.7

See [source and symbol notes](references/integration17.md) for the action scan, route clipping, event camera, suspension and d3fc label layout. MIT license texts are in THIRD-PARTY.txt.
