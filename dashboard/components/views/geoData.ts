
// Simplified US States Path Data (Equirectangular Projection Approximation)
// Bounds: Longitude [-125, -67], Latitude [24, 50]
// This allows direct linear mapping of lat/long to x/y.

export interface StatePath {
  id: string;
  name: string;
  d: string;
}

export const US_BOUNDS = {
  minLon: -125,
  maxLon: -66,
  minLat: 24,
  maxLat: 50
};

export const US_STATES_PATHS: StatePath[] = [
  { id: 'WA', name: 'Washington', d: 'M 68,38 L 138,50 L 134,108 L 70,102 L 56,85 L 58,58 Z' },
  { id: 'OR', name: 'Oregon', d: 'M 58,102 L 134,108 L 142,110 L 130,168 L 48,160 L 46,125 Z' },
  { id: 'CA', name: 'California', d: 'M 48,160 L 130,168 L 115,230 L 175,310 L 140,350 L 90,330 L 40,200 Z' },
  { id: 'ID', name: 'Idaho', d: 'M 138,50 L 165,60 L 180,150 L 142,155 L 134,108 Z' },
  { id: 'NV', name: 'Nevada', d: 'M 130,168 L 205,172 L 195,270 L 145,285 L 115,230 Z' },
  { id: 'UT', name: 'Utah', d: 'M 205,172 L 265,175 L 260,260 L 200,255 Z' },
  { id: 'AZ', name: 'Arizona', d: 'M 195,270 L 260,260 L 255,355 L 200,355 L 175,310 Z' },
  { id: 'MT', name: 'Montana', d: 'M 165,60 L 330,75 L 325,145 L 180,150 Z' },
  { id: 'WY', name: 'Wyoming', d: 'M 205,150 L 325,155 L 320,220 L 200,215 Z' },
  { id: 'CO', name: 'Colorado', d: 'M 260,220 L 375,225 L 370,290 L 260,285 Z' },
  { id: 'NM', name: 'New Mexico', d: 'M 255,290 L 365,295 L 360,365 L 255,360 Z' },
  { id: 'ND', name: 'North Dakota', d: 'M 330,75 L 440,78 L 438,140 L 325,145 Z' },
  { id: 'SD', name: 'South Dakota', d: 'M 325,145 L 438,140 L 435,195 L 320,195 Z' },
  { id: 'NE', name: 'Nebraska', d: 'M 320,195 L 435,195 L 445,245 L 325,240 Z' },
  { id: 'KS', name: 'Kansas', d: 'M 325,240 L 455,245 L 458,295 L 325,290 Z' },
  { id: 'OK', name: 'Oklahoma', d: 'M 325,290 L 458,295 L 460,340 L 365,335 L 365,295 Z' },
  { id: 'TX', name: 'Texas', d: 'M 325,290 L 365,295 L 365,335 L 460,340 L 455,390 L 390,440 L 350,400 L 300,360 Z' },
  { id: 'MN', name: 'Minnesota', d: 'M 440,78 L 490,80 L 510,140 L 460,140 L 438,140 Z' },
  { id: 'IA', name: 'Iowa', d: 'M 435,195 L 505,195 L 515,235 L 445,245 Z' },
  { id: 'MO', name: 'Missouri', d: 'M 445,245 L 515,235 L 540,295 L 510,315 L 458,295 Z' },
  { id: 'AR', name: 'Arkansas', d: 'M 458,295 L 530,300 L 525,360 L 460,360 Z' },
  { id: 'LA', name: 'Louisiana', d: 'M 460,340 L 525,340 L 540,400 L 500,410 L 480,385 Z' },
  { id: 'WI', name: 'Wisconsin', d: 'M 490,120 L 530,125 L 540,195 L 505,195 L 495,160 Z' },
  { id: 'IL', name: 'Illinois', d: 'M 505,195 L 545,195 L 550,280 L 515,290 Z' },
  { id: 'MI', name: 'Michigan', d: 'M 530,110 L 580,115 L 590,185 L 545,190 L 535,130 Z M 510,120 L 530,120 L 525,140 L 505,135 Z' },
  { id: 'IN', name: 'Indiana', d: 'M 545,195 L 585,198 L 575,265 L 545,260 Z' },
  { id: 'KY', name: 'Kentucky', d: 'M 550,260 L 620,250 L 640,275 L 540,285 Z' },
  { id: 'TN', name: 'Tennessee', d: 'M 530,285 L 650,275 L 635,310 L 530,310 Z' },
  { id: 'MS', name: 'Mississippi', d: 'M 525,310 L 565,310 L 560,400 L 530,400 Z' },
  { id: 'AL', name: 'Alabama', d: 'M 565,310 L 605,305 L 610,395 L 570,400 Z' },
  { id: 'OH', name: 'Ohio', d: 'M 585,198 L 635,190 L 640,245 L 585,250 Z' },
  { id: 'WV', name: 'West Virginia', d: 'M 615,245 L 650,230 L 665,265 L 620,270 Z' },
  { id: 'VA', name: 'Virginia', d: 'M 620,270 L 665,265 L 690,250 L 715,295 L 630,295 Z' },
  { id: 'NC', name: 'North Carolina', d: 'M 630,295 L 715,295 L 730,305 L 695,330 L 635,330 Z' },
  { id: 'SC', name: 'South Carolina', d: 'M 635,330 L 695,330 L 680,370 L 645,365 Z' },
  { id: 'GA', name: 'Georgia', d: 'M 605,305 L 645,310 L 655,385 L 610,395 Z' },
  { id: 'FL', name: 'Florida', d: 'M 570,395 L 655,385 L 680,430 L 710,470 L 680,490 L 640,440 L 590,410 Z' },
  { id: 'PA', name: 'Pennsylvania', d: 'M 635,190 L 705,175 L 710,225 L 640,235 Z' },
  { id: 'NY', name: 'New York', d: 'M 680,140 L 715,130 L 720,185 L 710,225 L 670,225 L 640,185 Z' },
  { id: 'VT', name: 'Vermont', d: 'M 715,130 L 730,125 L 735,165 L 720,170 Z' },
  { id: 'NH', name: 'New Hampshire', d: 'M 730,125 L 745,120 L 750,165 L 735,165 Z' },
  { id: 'ME', name: 'Maine', d: 'M 745,120 L 760,80 L 790,100 L 750,150 Z' },
  { id: 'MA', name: 'Massachusetts', d: 'M 720,170 L 760,165 L 760,185 L 720,185 Z' },
  { id: 'RI', name: 'Rhode Island', d: 'M 750,185 L 760,185 L 760,195 L 750,195 Z' },
  { id: 'CT', name: 'Connecticut', d: 'M 725,185 L 750,185 L 745,200 L 725,200 Z' },
  { id: 'NJ', name: 'New Jersey', d: 'M 710,200 L 725,195 L 725,230 L 700,225 Z' },
  { id: 'DE', name: 'Delaware', d: 'M 700,225 L 715,225 L 715,245 L 705,245 Z' },
  { id: 'MD', name: 'Maryland', d: 'M 665,230 L 715,225 L 715,255 L 680,260 Z' }
];
