# Urban Microclimate Refugia & Pollinator Thermal Mapper

Interactive thermal ecology workbench pairing simulated **LWIR thermal drone orthomosaics** with insect thermal performance thresholds ($T_{\text{opt}}, CT_{\max}$) to locate urban heat refugia (shaded wall crevices, utility box margins) and optimize low-cost shade retrofits.

## Features
- **Interactive 12×16 Thermal Drone Grid**: Click any urban cell to deploy or remove low-cost shade sails and masonry crevice baffles.
- **Insect Guild Thermal Models**: Models *Apis mellifera*, *Bombus terrestris*, *Episyrphus balteatus*, and *Osmia bicornis* foraging connectivity and survival under +32 °C to +46 °C heatwaves.
- **Transect Comparison & CSV Export**: Visualizes before/after street-canyon cooling and exports full grid telemetry.

## Local Verification
```bash
npm install
npm test
npm run build
```
