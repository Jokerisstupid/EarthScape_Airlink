# Photon Airlink · Exhibition build

Atta Muhammad · Commecs College · Karachi · 29 December 2026

**Can a picture survive a broken network?** Let a visitor choose the message and the failure. Compare received bytes before and after a cut. A second experiment asks whether an airborne relay can recover a receiver with no working rooftop connection.

## Running the exhibit

Open EarthScape_Airlink.html locally on a WebGL 2 desktop browser. Use the globe’s **Launch Photon** for free play or **Showtime** for a hands-free loop. The prepared atlas and simulator work offline. Optional remote tiles, references and external links need connectivity. For a one-minute pitch see START_HERE.txt. Area_results.csv contains the calculated starting conditions for each area.

## What the demonstration measures

The 480 × 240 canvas becomes 240 separate RGBA row payloads of 1,920 bytes each. Two browser memory buffers represent sender and receiver. A row is copied into the receive buffer only on arrival. In-flight rows on abandoned paths are put back into the queue. A blocked receiver keeps completed rows. Verification checks each of the 460,800 decoded bytes for equality. For imported images this compares the scaled canvas rather than the original compressed file. The simulator reads images locally and has no image-upload service.

The free-play sample opens partway through a postcard. Create and Send again start a new transfer at zero. Blackout cuts the rooftop links incident to the selected receiver. A drone that is already carrying traffic can keep the transfer alive during Blackout. If the previous transfer has finished, Blackout queues another one. A finished picture remains verified after later single cuts. A broken link stays broken until repaired.

### Reproduce the Commecs trial

| Ground condition | Independent routes | Maximum dispatch rate |
| --- | ---: | ---: |
| Original network | 2 | 24 rows per simulated second |
| Cut B–C | 1 | 12 |
| Cut both rooftop feeds into D, no drone | 0 | 0 |
| Keep both cuts and add an aligned drone | 1 | 12 |
| Restore both ground routes while keeping the drone | 3 | 36 |

A separate height experiment leaves the unmodified ground links in place. Lower only D's mast to 2 m. The model blocks both beams. At 3 m one clears. At 5 m both clear. This threshold belongs to the local geometry. It changes in other areas. Compare Habib and Jauhar Chowrangi in Area_results.csv.

## How the model works

- Seven starter sites form a six-site ring with a two-link cross connection through G. Every edge belongs to a cycle. Any one link can fail while all sites remain connected. Edited networks can lose that property. The result says nothing about arbitrary simultaneous failures.
- Dijkstra gives the shortest usable rooftop path by geometric distance. Fly path follows that path. The separate flow solver constructs a unit-capacity, undirected residual network and decomposes the maximum flow into edge-disjoint paths. Shared towers are allowed. Dashed cool lines are standby paths and the green aerial bypass is independent. The dock prints the first active path and the aggregate nominal rate. Test all checks single cuts in the working ground graph.
- The 3D beam test intersects a segment with roof prisms, including polygon holes. It uses the estimated local roof height plus 0.5 m overhead clearance. City geometry is converted to local metres near Karachi. Ray tests and offsets are approximate. Buildings are static. Decorative details do not obstruct signals.
- A drone relays between powered endpoints if both segments are clear and each 3D length is at most 245 m. At the default 95 m altitude the Commecs legs are about 183 m and 171 m. The challenge shows the range intersection at flight altitude. Obstacles may still block a link there. Auto align samples a finite set of positions in free play. It can fail for custom endpoints. Deployment is animated and is not a collision-checked flight plan.
- For illustration, dispatch is 12 rows per path per simulated second. Simulated travel time in milliseconds is the smaller of 2,900 and 950 + 1.4 × path length in metres. This makes transit visible. A paused or slow renderer can stretch elapsed wall time. The challenge uses the same simulation clock. Wind is deterministic lateral drift. Loss of a working relay retries unfinished packets. The shortest completion time for the current area is kept in memory until reload.
- The challenge starts with an interrupted transfer after a reproducible initial dispatch. Free play returns to the saved ground layout with a fresh transmission. Showtime temporarily runs its own postcard and layout. Change areas in free play. The original Atlas is available through the Atlas button.

## Research decisions

[Taara's account of planning optical paths](https://www.taaraconnect.com/post/predicting-the-path-of-light) motivated the height and clearance experiment. [A field study of UAV-assisted hybrid optical and radio links](https://ieeexplore.ieee.org/abstract/document/11368892) inspired the recovery demonstration. The project uses one simplified simulated optical relay. All ranges, rates, timings and gusts are chosen for teaching. [Maximum flow and minimum cut](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.flow.minimum_cut.html) provide a separate way to check usable capacity. [Dijkstra's original paper](https://doi.org/10.1007/BF01386390) covers shortest paths.

## Verification

The software checks exercise the same source used to generate the HTML. Counts below refer to separate tests with overlapping cases.

| Run | Result |
| --- | --- |
| verify.cjs | 193,305 ordered path comparisons including self-pairs against Floyd–Warshall, over 3,945 ground states. All 120 individual link cuts on the 15 default layouts kept all seven sites connected. |
| verify-air.cjs | 80,640 comparisons of computed path count against exhaustive minimum cuts. Each of 15 layouts also passed a mid-transfer hold and recovery with a clear drone route. |
| stress.cjs | 180 reproducible transfer trials with 6,480 path-set updates and a final stable aerial path. All 180 matched. Flipping a received byte deliberately made the equality check fail. |
| sweep.py | Chromium offline at 1920 × 904. Each of the 120 ground links could be hit by the simulator's projected click handler at a visible map coordinate. Each was cut and undone separately. |
| interactive_test.py | Offline Chromium at 1366 × 768. Drawing, text, a link cut, stalled delivery, drone drag out of range, alignment, verified receipt, local PNG import, network test, power, day/night controls, help and return to Atlas passed. |
| region_test.py | Offline, all 15 areas switched from two paths to zero during Blackout. Each drone restored a clear path with both legs in range. |
| pilot_test.py | Commecs pilot steering, byte match, retry, keyboard input and return to free play passed. |
| demo_test.py | Automatic animated cut, blackout, launch, verified delivery, loop restart and exit in Chromium. |

The tests used Chromium 131 headless with software WebGL (SwiftShader) in this build environment. Only the automatic demo test kept normal motion for its entire sequence. This is a desktop exhibit. No FPS claim is made for Windows, Edge, an Intel iGPU or the actual venue. Confirm the browser can use graphics acceleration before presenting. The tests validate program behaviour. They do not verify measured rooftop heights, real towers, terrestrial weather losses, flight safety, actual emergency coverage or telecom throughput.

## Rebuild and repeat

From the extracted folder with Node.js 24, run the following commands. Node and Playwright are only for development.

```sh
node source/build.mjs
node verify.cjs
node verify-air.cjs
node stress.cjs
node areas.cjs
```

For browser checks, install Python Playwright and its Chromium browser. Set CHROMIUM to an alternate executable if needed. Run the individual Python test scripts from the extracted folder using Python 3. They use a local file URL and offline browser context. Each script uses base.py. Diagnostic screenshots stay in a temporary folder.

The build uses the packed V6 atlas, the existing rooftop engine and the Photon ground layouts. No external package downloads are needed for the HTML build. The source folder includes data, fonts, dependencies, model, interface, flight rendering, testable packet and routing code. Preserve the geographic credits, the embedded notices and the font licences, including those for DM Sans and Space Grotesk in source/font.txt. The included satellite material is for noncommercial education.

## Attribution

- MapLibre GL JS 5.15.0, Earcut 3.0.2 for preprocessing, and Noto Sans. See source/license.txt and source/font.txt.
- OpenFreeMap, © OpenMapTiles and © OpenStreetMap contributors. ODbL 1.0 applies to the OSM-derived data, place extract and mapped outlines. Preserve visible credits. https://www.openstreetmap.org/copyright and https://opendatacommons.org/licenses/odbl/1-0/ and https://openfreemap.org/
- GeoNames cities15000, filtered and normalized, CC BY 4.0. https://download.geonames.org/export/dump/ . Natural Earth 110m country labels, public domain, https://www.naturalearthdata.com/
- Google Open Buildings v3, tile 3eb, filtered for confidence ≥ 0.68, size ≥ 24 m², location, validity and overlap with mapped buildings, then simplified. Google Open Buildings Temporal v1, S2 3f, EPSG 32642, 2023-06-30, sampled within building outlines. Both under CC BY 4.0. https://sites.research.google/open-buildings/ and https://sites.research.google/gr/open-buildings/temporal/ and https://creativecommons.org/licenses/by/4.0/
- EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024). Selected satellite images and derived crops used under CC BY-NC-SA 4.0 for noncommercial education. Preserve credits and share adapted imagery on those terms. https://cloudless.eox.at/ and https://creativecommons.org/licenses/by-nc-sa/4.0/
- Blue Marble, August 2004, Reto Stöckli, NASA GSFC. NASA GIBS BlueMarble_ShadedRelief_Bathymetry, VIIRS_CityLights_2012, IMERG_Precipitation_Rate and associated legend, reprojected, tiled or composited for display. https://nasa-gibs.github.io/gibs-api-docs/access-basics/ and https://worldview.earthdata.nasa.gov/?l=IMERG_Precipitation_Rate
- Pakistan Federal Flood Commission daily report, 28 August 2020, page 4. https://ffc.gov.pk/wp-content/uploads/2020/08/DFSR-28-08-2020.pdf#page=4
