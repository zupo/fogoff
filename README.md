# Fugoff

Explore eight proposed residential towers around Park Tabor within 1.5 km of Ljubljana Castle. Switch between the existing city and the proposal, adjust the tower height, and select a tower to see which building it replaces.

Run `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost](http://localhost:8000). The site needs WebGL 2. Run `make check` with Node.js to check the script and replacement sites.

Building footprints and streets © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [derived map data](model/map.json) is available under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Elevations use [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). The model simplifies terrain and estimates missing building heights. The fog layer and clearings illustrate the idea and do not predict weather or airflow.

## Winter fog

The default scenario places 250 m intakes above 180 m of fog. Weather settings control fog depth, temperature inversion and humidity aloft. The estimate blends saturated air at 0 °C with the air above the fog across a gradual transition. It then models compression during descent without heat exchange or condensation. The outlet reading describes air inside the shaft before it mixes with street air.

The illustration uses the outlet moisture deficit and intake exposure to vary the spread and strength of each clearing. Where they overlap, each tower removes a fraction of the remaining fog. The assumed spread is uncalibrated. Wind, fan capacity, liquid water content and building wakes are omitted.

[Three.js](model/three-LICENSE.txt) and [Manrope](manrope-LICENSE.txt) are bundled locally.
