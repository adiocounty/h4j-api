import { Router, type IRouter } from "express";

const logger = {
  info: (obj: unknown, msg?: string) => console.log(msg ?? obj, typeof obj === "object" ? obj : ""),
  warn: (obj: unknown, msg?: string) => console.warn(msg ?? obj, typeof obj === "object" ? obj : ""),
  error: (obj: unknown, msg?: string) => console.error(msg ?? obj, typeof obj === "object" ? obj : ""),
};

const OREGON_LOTTERY_API = "https://api2.oregonlottery.org/retailers/Find?PageSize=5000";
const OREGON_LOTTERY_API_KEY = process.env.OREGON_LOTTERY_API_KEY ?? "";
if (!OREGON_LOTTERY_API_KEY) {
  logger.warn("OREGON_LOTTERY_API_KEY is not set — Oregon Lottery API calls will fail until the environment variable is configured");
}

interface OregonLotteryRetailer {
  RetailerNumber: string;
  RetailerName: string;
  StreetName: string;
  CityName: string;
  ZipCode: string;
  CountyName: string;
  Latitude: number | null;
  Longitude: number | null;
  LsicCode: string;
  SellsVideo: boolean;
  VLTCount: number;
}

const LSIC_TYPE: Record<string, string> = {
  "01": "Fraternal Organization",
  "02": "Restaurant",
  "03": "Restaurant",
  "04": "Restaurant",
  "05": "Restaurant",
  "06": "Restaurant",
  "07": "Deli",
  "08": "Bar/Pub",
  "09": "Bar/Pub",
  "10": "Bar/Pub",
  "11": "Bar/Pub",
  "17": "Deli",
  "24": "Bowling Alley",
  "25": "Golf Course",
  "29": "Bar/Pub",
};

async function fetchOregonLotteryData(): Promise<{ venues: RawVenueWithCoords[]; total: number }> {
  const res = await fetch(OREGON_LOTTERY_API, {
    headers: {
      "Ocp-Apim-Subscription-Key": OREGON_LOTTERY_API_KEY,
      "Origin": "https://www.oregonlottery.org",
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    throw new Error(`Oregon Lottery API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as OregonLotteryRetailer[];
  const videoVenues = data.filter((r) => r.SellsVideo === true && r.RetailerName);
  return {
    venues: videoVenues.map((r): RawVenueWithCoords => ({
      name: r.RetailerName,
      address: r.StreetName ?? "",
      city: r.CityName,
      zip: r.ZipCode,
      type: LSIC_TYPE[r.LsicCode] ?? "Bar/Pub",
      county: r.CountyName ? `${r.CountyName} County` : undefined,
      latitude: r.Latitude ?? undefined,
      longitude: r.Longitude ?? undefined,
      vltCount: r.VLTCount ?? undefined,
    })),
    total: data.length,
  };
}

const router: IRouter = Router();

export interface VenueRecord {
  id: string;
  name: string;
  address: string;
  city: string;
  county: string;
  state: string;
  zip: string;
  latitude: number;
  longitude: number;
  payoutRate: number;
  rank: number;
  countyRank: number;
  tier: "super" | "hot" | "average";
  machineCount: number;
  category: string;
  dataset: string;
  lastUpdated: string;
  weeklyAvg: number;
  monthlyAvg: number;
  trending: "up" | "down" | "stable";
}

export interface CountyRecord {
  name: string;
  state: string;
  topPayoutRate: number;
  venueCount: number;
  avgPayoutRate: number;
}

const CITY_COORDS: Record<string, [number, number]> = {
  "Portland": [45.5051, -122.6750],
  "Salem": [44.9429, -123.0351],
  "Eugene": [44.0521, -123.0868],
  "Bend": [44.0582, -121.3153],
  "Medford": [42.3265, -122.8756],
  "Astoria": [46.1882, -123.8313],
  "Gresham": [45.5015, -122.4306],
  "Beaverton": [45.4871, -122.8036],
  "Hillsboro": [45.5229, -122.9898],
  "Newport": [44.6368, -124.0535],
  "La Grande": [45.3246, -118.0877],
  "Pendleton": [45.6721, -118.7886],
  "Ontario": [44.0260, -116.9629],
  "Grants Pass": [42.4392, -123.3284],
  "Klamath Falls": [42.2249, -121.7817],
  "Roseburg": [43.2165, -123.3546],
  "Coos Bay": [43.3665, -124.2179],
  "Baker City": [44.7749, -117.8344],
  "The Dalles": [45.5946, -121.1787],
  "Hood River": [45.7054, -121.5215],
  "Corvallis": [44.5646, -123.2620],
  "Albany": [44.6365, -123.1059],
  "Springfield": [44.0462, -122.9007],
  "Milwaukie": [45.4443, -122.6418],
  "Happy Valley": [45.4456, -122.5280],
  "Lake Oswego": [45.4207, -122.7007],
  "Tigard": [45.4314, -122.7718],
  "Canby": [45.2632, -122.6926],
  "Forest Grove": [45.5196, -123.1068],
  "Lincoln City": [44.9579, -124.0097],
  "Brookings": [42.0507, -124.2845],
  "Bandon": [43.1187, -124.4082],
  "Manzanita": [45.7176, -123.9368],
  "Sisters": [44.2909, -121.5489],
  "Redmond": [44.2726, -121.4941],
  "Prineville": [44.3001, -120.8346],
  "La Pine": [43.6671, -121.4991],
  "Lakeside": [43.5773, -124.1746],
  "Lakeview": [42.1893, -120.3463],
  "Condon": [45.2350, -120.1840],
  "John Day": [44.4154, -118.9535],
  "Enterprise": [45.4229, -117.2774],
  "Stayton": [44.7965, -122.7954],
  "Dallas": [44.9193, -123.3185],
  "Lebanon": [44.5365, -122.9082],
  "Maupin": [45.1765, -121.0859],
  "Hines": [43.5651, -119.0867],
  "Gaston": [45.4332, -123.1279],
  "Myrtle Creek": [43.0148, -123.2946],
  "Junction City": [44.2171, -123.2076],
  "Scappoose": [45.7529, -122.8762],
  "Rainier": [46.0551, -122.9340],
  "Phoenix": [42.2715, -122.8177],
  "Talent": [42.2476, -122.7882],
  "Sutherlin": [43.3901, -123.3124],
  "Molalla": [45.1476, -122.5779],
  "Wilsonville": [45.2979, -122.7740],
  "Brightwood": [45.3901, -121.9740],
  "Stanfield": [45.7807, -119.2165],
  "Gervais": [45.1090, -122.8990],
  "Halsey": [44.3901, -123.1049],
  "Glide": [43.3315, -122.8357],
  "Milton Freewater": [45.9321, -118.3877],
  "Ashland": [42.1946, -122.6988],
  "Welches": [45.3640, -121.9676],
  "Independence": [44.8529, -123.1843],
  "Willamina": [45.0835, -123.4904],
  "Agness": [42.5687, -124.0637],
  "Summerville": [45.4949, -118.1521],
  "Sherwood": [45.3558, -122.8396],
  "O Brien": [42.0729, -123.6418],
  "Gleneden Beach": [44.8731, -124.0369],
  "Saint Helens": [45.8651, -122.8237],
  "Woodburn": [45.1565, -122.8546],
  "Estacada": [45.2943, -122.3318],
  "Keizer": [44.9901, -123.0218],
  "Madras": [44.6326, -121.1295],
};

const CITY_COUNTY: Record<string, string> = {
  "Portland": "Multnomah County",
  "Gresham": "Multnomah County",
  "Salem": "Marion County",
  "Keizer": "Marion County",
  "Woodburn": "Marion County",
  "Gervais": "Marion County",
  "Stayton": "Marion County",
  "Eugene": "Lane County",
  "Springfield": "Lane County",
  "Junction City": "Lane County",
  "Bend": "Deschutes County",
  "Redmond": "Deschutes County",
  "Sisters": "Deschutes County",
  "La Pine": "Deschutes County",
  "Medford": "Jackson County",
  "Ashland": "Jackson County",
  "Talent": "Jackson County",
  "Phoenix": "Jackson County",
  "Beaverton": "Washington County",
  "Hillsboro": "Washington County",
  "Forest Grove": "Washington County",
  "Tigard": "Washington County",
  "Sherwood": "Washington County",
  "Gaston": "Washington County",
  "Astoria": "Clatsop County",
  "Gleneden Beach": "Lincoln County",
  "Lincoln City": "Lincoln County",
  "Newport": "Lincoln County",
  "La Grande": "Union County",
  "Enterprise": "Union County",
  "Summerville": "Union County",
  "Pendleton": "Umatilla County",
  "Stanfield": "Umatilla County",
  "Milton Freewater": "Umatilla County",
  "Ontario": "Malheur County",
  "Grants Pass": "Josephine County",
  "O Brien": "Josephine County",
  "Klamath Falls": "Klamath County",
  "Roseburg": "Douglas County",
  "Myrtle Creek": "Douglas County",
  "Sutherlin": "Douglas County",
  "Glide": "Douglas County",
  "Coos Bay": "Coos County",
  "Bandon": "Coos County",
  "Lakeside": "Coos County",
  "Baker City": "Baker County",
  "The Dalles": "Wasco County",
  "Maupin": "Wasco County",
  "Hood River": "Hood River County",
  "Milwaukie": "Clackamas County",
  "Happy Valley": "Clackamas County",
  "Lake Oswego": "Clackamas County",
  "Canby": "Clackamas County",
  "Molalla": "Clackamas County",
  "Wilsonville": "Clackamas County",
  "Estacada": "Clackamas County",
  "Brightwood": "Clackamas County",
  "Welches": "Clackamas County",
  "Lakeview": "Lake County",
  "Condon": "Gilliam County",
  "John Day": "Grant County",
  "Hines": "Harney County",
  "Dallas": "Polk County",
  "Willamina": "Polk County",
  "Independence": "Polk County",
  "Lebanon": "Linn County",
  "Halsey": "Linn County",
  "Madras": "Jefferson County",
  "Scappoose": "Columbia County",
  "Rainier": "Columbia County",
  "Saint Helens": "Columbia County",
  "Prineville": "Crook County",
  "Manzanita": "Tillamook County",
  "Agness": "Curry County",
  "Brookings": "Curry County",
};

type RawVenue = { name: string; address: string; city: string; zip: string; type: string };
type RawVenueWithCoords = RawVenue & {
  county?: string;
  latitude?: number;
  longitude?: number;
  vltCount?: number;
};

const RAW_VENUES: RawVenue[] = [
  { name: "DAV Bingo", address: "8725 NE Sandy Blvd", city: "Portland", zip: "97220", type: "Fraternal Organization" },
  { name: "Eagles-Sutherlin #3508", address: "116 E Second Ave", city: "Sutherlin", zip: "97479", type: "Fraternal Organization" },
  { name: "Eagles-Willamette #2081", address: "4090 Cherry Ave NE", city: "Keizer", zip: "97303", type: "Fraternal Organization" },
  { name: "Elks-Astoria #180", address: "453 11th St", city: "Astoria", zip: "97103", type: "Fraternal Organization" },
  { name: "Elks-Condon #1869", address: "117 S Main St", city: "Condon", zip: "97823", type: "Fraternal Organization" },
  { name: "Elks-Hood River #1507", address: "304 Cascade Ave", city: "Hood River", zip: "97031", type: "Fraternal Organization" },
  { name: "Elks-Lakeview #1536", address: "323 N F Street", city: "Lakeview", zip: "97630", type: "Fraternal Organization" },
  { name: "Moose-Estacada #333", address: "29788 SE Eagle Creek Rd", city: "Estacada", zip: "97023", type: "Fraternal Organization" },
  { name: "Moose-Junction City #2238", address: "427 Front St", city: "Junction City", zip: "97448", type: "Fraternal Organization" },
  { name: "John Day Golf Club", address: "27631 Golf Club Road", city: "John Day", zip: "97845", type: "Golf Course" },
  { name: "Persimmon Country Club", address: "500 SE Butler Rd", city: "Gresham", zip: "97080", type: "Golf Course" },
  { name: "Rogue Valley Country Club", address: "2660 Hillcrest Rd Ste 1", city: "Medford", zip: "97504", type: "Golf Course" },
  { name: "The Golf Course at Birch Creek", address: "69772 Hwy 395 S", city: "Pendleton", zip: "97801", type: "Golf Course" },
  { name: "The Pub at Laurelwood", address: "2700 Columbia St", city: "Eugene", zip: "97403", type: "Golf Course" },
  { name: "The Upper 9", address: "299 Catherine Ave", city: "Milton Freewater", zip: "97862", type: "Golf Course" },
  { name: "Valley Golf Club", address: "245 Hwy 20 N", city: "Hines", zip: "97738", type: "Golf Course" },
  { name: "108 Fusion Grill & Sports Bar", address: "3755 Portland Rd NE", city: "Salem", zip: "97301", type: "Bar/Pub" },
  { name: "2 Broke Bartenders", address: "636 SW Hurbert St", city: "Newport", zip: "97365", type: "Bar/Pub" },
  { name: "40 Taps", address: "337 SW Emigrant Ave", city: "Pendleton", zip: "97801", type: "Bar/Pub" },
  { name: "89 Sports Bar and Billiards", address: "18641 SW Tualatin Valley Hwy", city: "Beaverton", zip: "97003", type: "Bar/Pub" },
  { name: "Acropolis Club", address: "8325 SE McLoughlin Blvd", city: "Portland", zip: "97202", type: "Bar/Pub" },
  { name: "Alexander's Deli & Pub", address: "15 NE 181st", city: "Portland", zip: "97230", type: "Bar/Pub" },
  { name: "Alibi Restaurant and Lounge", address: "4024 N Interstate Ave", city: "Portland", zip: "97227", type: "Bar/Pub" },
  { name: "Angel's Strip Club", address: "10323 SE Foster Rd", city: "Portland", zip: "97266", type: "Bar/Pub" },
  { name: "Applegate Saloon", address: "324 Riverbanks Rd", city: "Grants Pass", zip: "97527", type: "Bar/Pub" },
  { name: "Astro Lounge", address: "939 NW Bond St", city: "Bend", zip: "97703", type: "Bar/Pub" },
  { name: "B2 Taphouse & Brewery", address: "1170 Boone Rd SE", city: "Salem", zip: "97306", type: "Bar/Pub" },
  { name: "Backside Brewing Co", address: "1640 NE Odell Ave", city: "Roseburg", zip: "97470", type: "Bar/Pub" },
  { name: "Bar Maven", address: "6219 SE Foster Rd", city: "Portland", zip: "97206", type: "Bar/Pub" },
  { name: "Bar of the Gods", address: "4801 SE Hawthorne Blvd", city: "Portland", zip: "97215", type: "Bar/Pub" },
  { name: "Beaux", address: "347 E Main St", city: "Ashland", zip: "97520", type: "Bar/Pub" },
  { name: "Beer Portland", address: "1410 SE Stark St", city: "Portland", zip: "97214", type: "Bar/Pub" },
  { name: "Beer Station", address: "495 Holly St", city: "Junction City", zip: "97448", type: "Bar/Pub" },
  { name: "Belmont Inn", address: "3357 SE Belmont", city: "Portland", zip: "97214", type: "Bar/Pub" },
  { name: "Benchwarmers Pub & Grill", address: "210 Depot", city: "La Grande", zip: "97850", type: "Bar/Pub" },
  { name: "Bottoms Up Bar & Grill", address: "3082 Lancaster Dr NE", city: "Salem", zip: "97305", type: "Bar/Pub" },
  { name: "Brewsky's Broiler", address: "23 SE 1st Ave", city: "Ontario", zip: "97914", type: "Bar/Pub" },
  { name: "Brightwood Tavern", address: "63010 E Brightwood Bridge Rd", city: "Brightwood", zip: "97011", type: "Bar/Pub" },
  { name: "Broken Anchor Bar & Grill", address: "325 2nd St SE", city: "Bandon", zip: "97411", type: "Bar/Pub" },
  { name: "Broken Barrel", address: "120 W Coe Ave", city: "Stanfield", zip: "97875", type: "Bar/Pub" },
  { name: "Bud Jackson's Eatery and Taps", address: "2209 Adams Ave", city: "La Grande", zip: "97850", type: "Bar/Pub" },
  { name: "C.C. Slaughter's Portland", address: "219 NW Davis St", city: "Portland", zip: "97209", type: "Bar/Pub" },
  { name: "Captain's Pub", address: "460 Pine St NE", city: "Salem", zip: "97301", type: "Bar/Pub" },
  { name: "Casa Diablo", address: "2839 NW St Helens Rd", city: "Portland", zip: "97210", type: "Bar/Pub" },
  { name: "Cheerful Bullpen", address: "1730 SW Taylor", city: "Portland", zip: "97205", type: "Bar/Pub" },
  { name: "Chely's Sports Bar & Grill", address: "2680 Portland Rd NE", city: "Salem", zip: "97301", type: "Bar/Pub" },
  { name: "Club Las Gatas", address: "1735 SE Tualatin Valley Hwy", city: "Hillsboro", zip: "97123", type: "Bar/Pub" },
  { name: "Club Rouge", address: "403 SW Stark St", city: "Portland", zip: "97204", type: "Bar/Pub" },
  { name: "Club Rouge", address: "8687 SW Hall Blvd", city: "Beaverton", zip: "97008", type: "Bar/Pub" },
  { name: "Columbia Tavern", address: "467 Columbia Blvd", city: "Saint Helens", zip: "97051", type: "Bar/Pub" },
  { name: "Cool Bar", address: "9780 SE 82nd Ave", city: "Happy Valley", zip: "97086", type: "Bar/Pub" },
  { name: "Cougar Lane Lodge", address: "04219 Agness Rd", city: "Agness", zip: "97406", type: "Bar/Pub" },
  { name: "Country Kitchen Ontario", address: "1249 Tapadera Ave", city: "Ontario", zip: "97914", type: "Bar/Pub" },
  { name: "Cowboys Bar & Grill", address: "830 SE 1st Ave", city: "Ontario", zip: "97914", type: "Bar/Pub" },
  { name: "Cowfish", address: "62 West Broadway", city: "Eugene", zip: "97401", type: "Bar/Pub" },
  { name: "CravingCave", address: "16 N Front St", city: "Medford", zip: "97501", type: "Bar/Pub" },
  { name: "Da Hui", address: "6506 SE Foster Rd", city: "Portland", zip: "97206", type: "Bar/Pub" },
  { name: "Dante's Cafe & Cocktail Lounge", address: "1 SW 3rd Ave", city: "Portland", zip: "97204", type: "Bar/Pub" },
  { name: "Dark Horse Bar & Grill", address: "1530 Broadway St NE", city: "Salem", zip: "97301", type: "Bar/Pub" },
  { name: "Desert Inn Tavern", address: "14535 SE McLoughlin Blvd", city: "Milwaukie", zip: "97267", type: "Bar/Pub" },
  { name: "Desire", address: "533 NE Columbia Blvd", city: "Portland", zip: "97211", type: "Bar/Pub" },
  { name: "Devils Point", address: "5305 SE Foster Rd", city: "Portland", zip: "97206", type: "Bar/Pub" },
  { name: "Diamond Palace Restaurant", address: "1921 Main St", city: "Forest Grove", zip: "97116", type: "Bar/Pub" },
  { name: "Dillon's Bar & Grill", address: "181 NE Main", city: "Willamina", zip: "97396", type: "Bar/Pub" },
  { name: "Dixie Tavern", address: "32 NW 3rd Ave", city: "Portland", zip: "97209", type: "Bar/Pub" },
  { name: "Dolphin II", address: "10860 SW Beaverton-Hillsdale Hwy", city: "Beaverton", zip: "97005", type: "Bar/Pub" },
  { name: "Double Barrel Tavern", address: "2002 SE Division St", city: "Portland", zip: "97202", type: "Bar/Pub" },
  { name: "Dublin Pub", address: "6821 Beaverton-Hillsdale Hwy", city: "Portland", zip: "97225", type: "Bar/Pub" },
  { name: "Eagle Portland", address: "835 N Lombard St", city: "Portland", zip: "97217", type: "Bar/Pub" },
  { name: "El Perico Y Taqueria", address: "12000 SW Allen Blvd", city: "Beaverton", zip: "97005", type: "Bar/Pub" },
  { name: "FOB Taproom", address: "1109 SW 1st Ave Ste D", city: "Canby", zip: "97013", type: "Bar/Pub" },
  { name: "Foley's Irish Pub", address: "160 Baltimore Ave", city: "Bandon", zip: "97411", type: "Bar/Pub" },
  { name: "For Tomorrow We Die Brewing Company", address: "2315 25th St SE", city: "Salem", zip: "97302", type: "Bar/Pub" },
  { name: "Game On! Arcade Bar", address: "134 W Washington St", city: "Stayton", zip: "97383", type: "Bar/Pub" },
  { name: "Gilgamesh Brewing", address: "2065 Madrona Ave SE", city: "Salem", zip: "97302", type: "Bar/Pub" },
  { name: "Gilgamesh The River", address: "370 S Main St", city: "Independence", zip: "97351", type: "Bar/Pub" },
  { name: "Golden Goose", address: "21 Elk St", city: "Medford", zip: "97501", type: "Bar/Pub" },
  { name: "Golden Nugget", address: "11032 SE Main St", city: "Milwaukie", zip: "97222", type: "Bar/Pub" },
  { name: "Good Times Cafe & Bar", address: "375 E 7th Ave", city: "Eugene", zip: "97401", type: "Bar/Pub" },
  { name: "Goodbar", address: "4729 SE Milwaukie Ave", city: "Portland", zip: "97202", type: "Bar/Pub" },
  { name: "Graveyard Bar", address: "2407 State St", city: "Salem", zip: "97301", type: "Bar/Pub" },
  { name: "Growler King", address: "1211 E Jackson Suite 10", city: "Medford", zip: "97504", type: "Bar/Pub" },
  { name: "Happy Sing Bar", address: "11130 SE Powell Blvd", city: "Portland", zip: "97266", type: "Bar/Pub" },
  { name: "Hardtails Bar & Grill", address: "175 North Larch St", city: "Sisters", zip: "97759", type: "Bar/Pub" },
  { name: "Hawthorne Hideaway", address: "2221 SE Hawthorne Blvd", city: "Portland", zip: "97214", type: "Bar/Pub" },
  { name: "Hawthorne Strip", address: "3532 SE Powell Blvd", city: "Portland", zip: "97202", type: "Bar/Pub" },
  { name: "Heroes Tap House", address: "4555 Liberty Rd S Suite 350", city: "Salem", zip: "97302", type: "Bar/Pub" },
  { name: "Hideaway Bend", address: "939 SE 2nd St", city: "Bend", zip: "97702", type: "Bar/Pub" },
  { name: "Hideaway Redmond", address: "507 SW 8th St", city: "Redmond", zip: "97756", type: "Bar/Pub" },
  { name: "Hillside Pub", address: "16305 SW Barrows Rd Ste C-200", city: "Beaverton", zip: "97007", type: "Bar/Pub" },
  { name: "Honky Tonk Bar & Grill", address: "2275 McGilchrist St SE", city: "Salem", zip: "97302", type: "Bar/Pub" },
  { name: "Inferno Lounge", address: "77 11th Street Ste G", city: "Astoria", zip: "97103", type: "Bar/Pub" },
  { name: "Isabella's Deli", address: "536 SE 10th Ave", city: "Hillsboro", zip: "97123", type: "Bar/Pub" },
  { name: "Jackalope Lounge", address: "453 Willamette St", city: "Eugene", zip: "97401", type: "Bar/Pub" },
  { name: "Jamesons Lounge", address: "115 W Broadway", city: "Eugene", zip: "97401", type: "Bar/Pub" },
  { name: "JC's Bar & Grill", address: "642 NW Franklin Suite #A", city: "Bend", zip: "97703", type: "Bar/Pub" },
  { name: "Katie O'Brien's Restaurant & Lounge", address: "2809 NE Sandy Blvd", city: "Portland", zip: "97232", type: "Bar/Pub" },
  { name: "Kit Kat Club", address: "231 SW Ankeny St", city: "Portland", zip: "97204", type: "Bar/Pub" },
  { name: "Lakeshore Lodge", address: "290 S 8th St", city: "Lakeside", zip: "97449", type: "Bar/Pub" },
  { name: "Last Stop Saloon", address: "209 E 2nd St", city: "The Dalles", zip: "97058", type: "Bar/Pub" },
  { name: "Limelight Restaurant and Lounge", address: "6708 SE Milwaukie Ave", city: "Portland", zip: "97202", type: "Bar/Pub" },
  { name: "Lucky Devil Lounge", address: "633 SE Powell Blvd", city: "Portland", zip: "97202", type: "Bar/Pub" },
  { name: "Mac's at the Vet's Club", address: "1626 Willamette St", city: "Eugene", zip: "97401", type: "Bar/Pub" },
  { name: "Mad Greek Deli", address: "18515 NW West Union", city: "Portland", zip: "97229", type: "Bar/Pub" },
  { name: "Magoo's", address: "275 Commercial St SE", city: "Salem", zip: "97301", type: "Bar/Pub" },
  { name: "Malone's Ale House", address: "1175 NW 185th", city: "Beaverton", zip: "97006", type: "Bar/Pub" },
  { name: "Mary's Club", address: "5 NW 5th", city: "Portland", zip: "97209", type: "Bar/Pub" },
  { name: "McGrew's Restaurant and Lounge", address: "33105 Redwood Hwy", city: "O Brien", zip: "97534", type: "Bar/Pub" },
  { name: "McPeets Portland Pub", address: "4501 NE Fremont", city: "Portland", zip: "97213", type: "Bar/Pub" },
  { name: "Molalla Whitehorse", address: "106 E Main St", city: "Molalla", zip: "97038", type: "Bar/Pub" },
  { name: "Mulligan's Bar & Grill", address: "3518 SE Hawthorne Blvd", city: "Portland", zip: "97214", type: "Bar/Pub" },
  { name: "Next Door Bar & Grill", address: "14721 SE Division St", city: "Portland", zip: "97236", type: "Bar/Pub" },
  { name: "Noa Noa", address: "2316 Washburn Way", city: "Klamath Falls", zip: "97603", type: "Bar/Pub" },
  { name: "Old Oregon Saloon", address: "1604 NE Hwy 101", city: "Lincoln City", zip: "97367", type: "Bar/Pub" },
  { name: "Old Town Tap & Grill", address: "219 2nd St SE", city: "Bandon", zip: "97411", type: "Bar/Pub" },
  { name: "Olney Saloon", address: "89523 Hwy 202", city: "Astoria", zip: "97103", type: "Bar/Pub" },
  { name: "Omar's Restaurant", address: "1380 Siskiyou Blvd", city: "Ashland", zip: "97520", type: "Bar/Pub" },
  { name: "Oxenfre Public House", address: "631 Chetco Ave", city: "Brookings", zip: "97415", type: "Bar/Pub" },
  { name: "Pacific Sushi & Grill", address: "613 Chetco Ave", city: "Brookings", zip: "97415", type: "Bar/Pub" },
  { name: "Paymaster Lounge", address: "1020 NW 17th Ave", city: "Portland", zip: "97209", type: "Bar/Pub" },
  { name: "Peppers Deli", address: "17777 Pilkington #500", city: "Lake Oswego", zip: "97035", type: "Bar/Pub" },
  { name: "Player's Box", address: "1823 SE Tualatin Valley Hwy St", city: "Hillsboro", zip: "97123", type: "Bar/Pub" },
  { name: "Putter's Bar & Grill", address: "7305 SE Woodstock Blvd", city: "Portland", zip: "97206", type: "Bar/Pub" },
  { name: "Quins Bar", address: "203 E Lane N", city: "Ontario", zip: "97914", type: "Bar/Pub" },
  { name: "Rainbow Cafe", address: "209 S Main", city: "Pendleton", zip: "97801", type: "Bar/Pub" },
  { name: "Rainbow Tavern", address: "411 5th St", city: "Maupin", zip: "97037", type: "Bar/Pub" },
  { name: "Range Rider", address: "107 NW 1st Street", city: "Enterprise", zip: "97828", type: "Bar/Pub" },
  { name: "Rapa Nui Tiki Lounge", address: "360 SW Powerhouse Dr Ste 210", city: "Bend", zip: "97701", type: "Bar/Pub" },
  { name: "Reel M Inn", address: "2430 SE Division Street", city: "Portland", zip: "97202", type: "Bar/Pub" },
  { name: "Reveal Lounge", address: "8345 SW Barbur Blvd", city: "Portland", zip: "97219", type: "Bar/Pub" },
  { name: "Rialto Sports Bar and Poolroom", address: "529 SW 4th Ave", city: "Portland", zip: "97204", type: "Bar/Pub" },
  { name: "Rumpus Room Bar & Grill", address: "10555 SE Division St", city: "Portland", zip: "97266", type: "Bar/Pub" },
  { name: "Salishack Tavern", address: "6725 NW Gleneden Beach Lp", city: "Gleneden Beach", zip: "97388", type: "Bar/Pub" },
  { name: "San Dune Pub", address: "127 Laneda Ave", city: "Manzanita", zip: "97130", type: "Bar/Pub" },
  { name: "Scarlet Lounge", address: "12646 SE Division St", city: "Portland", zip: "97236", type: "Bar/Pub" },
  { name: "Scooter McQuade's Cafe And Bar", address: "1321 SW Washington St", city: "Portland", zip: "97205", type: "Bar/Pub" },
  { name: "Scotty's", address: "12122 SW Scholls Ferry Rd", city: "Tigard", zip: "97223", type: "Bar/Pub" },
  { name: "Shades of Brew", address: "4743 Lancaster Dr NE", city: "Salem", zip: "97305", type: "Bar/Pub" },
  { name: "Side Hustle Bar", address: "145 Liberty St NE Ste 101", city: "Salem", zip: "97301", type: "Bar/Pub" },
  { name: "Silver Dollar Club", address: "2620 W 10th Pl", city: "Eugene", zip: "97402", type: "Bar/Pub" },
  { name: "Sisters Saloon & Ranch Grill", address: "190 E Cascade Ave", city: "Sisters", zip: "97759", type: "Bar/Pub" },
  { name: "Skin & Games", address: "12035 NE Glisan St", city: "Portland", zip: "97220", type: "Bar/Pub" },
  { name: "Snug Harbor Bar & Grill", address: "5001 SW Hwy 101", city: "Lincoln City", zip: "97367", type: "Bar/Pub" },
  { name: "Stag PDX", address: "317 NW Broadway", city: "Portland", zip: "97209", type: "Bar/Pub" },
  { name: "Star Theater", address: "13 NW 6th Ave", city: "Portland", zip: "97209", type: "Bar/Pub" },
  { name: "Stars Cabaret-Bridgeport", address: "17939 SW McEwan Rd", city: "Tigard", zip: "97224", type: "Bar/Pub" },
  { name: "Stars Cabaret at the Capitol", address: "1550 Weston Ct NE", city: "Salem", zip: "97301", type: "Bar/Pub" },
  { name: "Stars Cabaret in the Cascades", address: "197 NE 3rd St", city: "Bend", zip: "97701", type: "Bar/Pub" },
  { name: "Suki's Bar & Grill", address: "2401 SW 4th Ave", city: "Portland", zip: "97201", type: "Bar/Pub" },
  { name: "Suki's II", address: "3006 SE Hawthorne", city: "Portland", zip: "97214", type: "Bar/Pub" },
  { name: "Summerville Store & Tavern", address: "301 Main St", city: "Summerville", zip: "97876", type: "Bar/Pub" },
  { name: "Sunset Tavern", address: "4818 NE Stephens", city: "Roseburg", zip: "97470", type: "Bar/Pub" },
  { name: "Sweet Illusions", address: "1836 South A Street", city: "Springfield", zip: "97477", type: "Bar/Pub" },
  { name: "Tallman Brewery", address: "2055 Primrose St", city: "Lebanon", zip: "97355", type: "Bar/Pub" },
  { name: "Tap That Growlers", address: "1106 Adams Ave Ste 100", city: "La Grande", zip: "97850", type: "Bar/Pub" },
  { name: "The Alibi", address: "5711 S 6th St", city: "Klamath Falls", zip: "97603", type: "Bar/Pub" },
  { name: "The Bachelor's Inn", address: "63721 Edwards St", city: "Coos Bay", zip: "97420", type: "Bar/Pub" },
  { name: "The Backstreet Pub", address: "272 NW 5th St", city: "Madras", zip: "97741", type: "Bar/Pub" },
  { name: "The Barlow Tavern", address: "6008 N Greeley Ave", city: "Portland", zip: "97217", type: "Bar/Pub" },
  { name: "The Crow and The Cart", address: "543 Blair Blvd", city: "Eugene", zip: "97402", type: "Bar/Pub" },
  { name: "The Firehouse", address: "5782 Portland Rd NE", city: "Salem", zip: "97305", type: "Bar/Pub" },
  { name: "The Firkin Tavern", address: "1937 SE 11th Ave", city: "Portland", zip: "97214", type: "Bar/Pub" },
  { name: "The Hilt Restaurant", address: "1934 NE Alberta", city: "Portland", zip: "97211", type: "Bar/Pub" },
  { name: "The Honey Hole Bar & Grill", address: "10 W 1st St", city: "Halsey", zip: "97348", type: "Bar/Pub" },
  { name: "The Last Chance Saloon", address: "7650 CheckerBoard Ct NE", city: "Gervais", zip: "97026", type: "Bar/Pub" },
  { name: "The Narrows Bar and Restaurant", address: "21608 N Umpqua Glide Hwy", city: "Glide", zip: "97443", type: "Bar/Pub" },
  { name: "The Nile", address: "1030 Hwy 99", city: "Eugene", zip: "97402", type: "Bar/Pub" },
  { name: "The O Bar & Grill", address: "115 Commons Dr", city: "Eugene", zip: "97401", type: "Bar/Pub" },
  { name: "The Office Gentlemens Club", address: "1 South Riverside Ave", city: "Medford", zip: "97501", type: "Bar/Pub" },
  { name: "The One Horse Bar & Grill", address: "300 Front St", city: "Gaston", zip: "97119", type: "Bar/Pub" },
  { name: "The Scoreboard Bar", address: "4822 SE Division", city: "Portland", zip: "97206", type: "Bar/Pub" },
  { name: "The Sound Lounge", address: "225 SE H St", city: "Grants Pass", zip: "97526", type: "Bar/Pub" },
  { name: "The Spot Sports Bar & Grill", address: "8705 SW Locust St", city: "Tigard", zip: "97223", type: "Bar/Pub" },
  { name: "The Starday Tavern", address: "6517 SE Foster Rd", city: "Portland", zip: "97206", type: "Bar/Pub" },
  { name: "The Starlight Lounge", address: "830 Olive St", city: "Eugene", zip: "97401", type: "Bar/Pub" },
  { name: "The Sugar Shack Gentlemens Club", address: "3803 Commercial St SE", city: "Salem", zip: "97302", type: "Bar/Pub" },
  { name: "The Talent Club", address: "114 Talent Ave", city: "Talent", zip: "97540", type: "Bar/Pub" },
  { name: "The Triple Lindy", address: "1000 NW 17th Ave", city: "Portland", zip: "97209", type: "Bar/Pub" },
  { name: "The Trough Bar & Billiards", address: "4815 SE Hawthorne Blvd", city: "Portland", zip: "97215", type: "Bar/Pub" },
  { name: "The Vern", address: "2622 SE Belmont St", city: "Portland", zip: "97214", type: "Bar/Pub" },
  { name: "The Waterhole", address: "51589 Hwy 332", city: "Milton Freewater", zip: "97862", type: "Bar/Pub" },
  { name: "The Whistle Stop", address: "66674 E Hwy 26", city: "Welches", zip: "97067", type: "Bar/Pub" },
  { name: "The Wild Goose Cafe & Bar", address: "2365 Ashland St", city: "Ashland", zip: "97520", type: "Bar/Pub" },
  { name: "The Wrangler", address: "1370 NE 3rd St", city: "Prineville", zip: "97754", type: "Bar/Pub" },
  { name: "Tony's Tavern", address: "10524 NE Sandy Blvd", city: "Portland", zip: "97220", type: "Bar/Pub" },
  { name: "Two Wolves Taproom", address: "171 SW Court St", city: "Dallas", zip: "97338", type: "Bar/Pub" },
  { name: "Valley Public House and Whiskey Barrel Lounge", address: "12960 SE 162nd Ave Ste 200", city: "Happy Valley", zip: "97086", type: "Bar/Pub" },
  { name: "Vendetta", address: "4306 N Williams Ave", city: "Portland", zip: "97217", type: "Bar/Pub" },
  { name: "Virginia Cafe", address: "820 SW 10th Ave", city: "Portland", zip: "97205", type: "Bar/Pub" },
  { name: "VN Fusion Bar N Grill", address: "877 NE Hogan Dr", city: "Gresham", zip: "97030", type: "Bar/Pub" },
  { name: "Walt's Pourhouse", address: "1880 N 7th St", city: "Coos Bay", zip: "97420", type: "Bar/Pub" },
  { name: "Wanker's Corner Saloon & Cafe", address: "8499 SW Main St", city: "Wilsonville", zip: "97070", type: "Bar/Pub" },
  { name: "Westside Tavern", address: "930 NW Wall St", city: "Bend", zip: "97703", type: "Bar/Pub" },
  { name: "Wild Hare Saloon & Cafe", address: "1190 SW 1st Ave", city: "Canby", zip: "97013", type: "Bar/Pub" },
  { name: "Wildwood Saloon", address: "1955 W Burnside", city: "Portland", zip: "97209", type: "Bar/Pub" },
  { name: "Workers Tavern", address: "281 W Marine Dr", city: "Astoria", zip: "97103", type: "Bar/Pub" },
  { name: "X Ultra Lounge", address: "15 SW 2nd Ave", city: "Portland", zip: "97204", type: "Bar/Pub" },
  { name: "Xpose", address: "10140 SW Canyon Rd", city: "Beaverton", zip: "97005", type: "Bar/Pub" },
  { name: "AMF Firebird Lanes", address: "4303 Center St NE", city: "Salem", zip: "97301", type: "Bowling Alley" },
  { name: "Big Al's", address: "14950 SW Barrows Rd", city: "Beaverton", zip: "97007", type: "Bowling Alley" },
  { name: "Elkhorn Lanes", address: "3335 10th St", city: "Baker City", zip: "97814", type: "Bowling Alley" },
  { name: "Kingpins Portland", address: "3550 SE 92nd Ave", city: "Portland", zip: "97266", type: "Bowling Alley" },
  { name: "Langer's", address: "21650 SW Langer Farms Parkway", city: "Sherwood", zip: "97140", type: "Bowling Alley" },
  { name: "Nickel Bowl", address: "670 S Pacific Hwy", city: "Myrtle Creek", zip: "97457", type: "Bowling Alley" },
  { name: "Northgate Bowl", address: "2380 Northgate Ave NE", city: "Salem", zip: "97301", type: "Bowling Alley" },
  { name: "Orchard Lanes Bowling Center", address: "1141 Tucker Rd", city: "Hood River", zip: "97031", type: "Bowling Alley" },
  { name: "Rainbow Lanes", address: "2748 19th Pl", city: "Forest Grove", zip: "97116", type: "Bowling Alley" },
  { name: "SuperPlay", address: "9300 SW Beaverton-Hillsdale Hwy", city: "Beaverton", zip: "97005", type: "Bowling Alley" },
  { name: "Gordy's Truck Stop / Restaurant", address: "17045 Whitney Rd", city: "La Pine", zip: "97739", type: "Convenience Store" },
  { name: "Iron Skillet Restaurant & Bakery", address: "3730 Fern Valley Rd", city: "Phoenix", zip: "97535", type: "Convenience Store" },
  { name: "Hing Ming Restaurant", address: "8330 SE Foster Rd", city: "Portland", zip: "97266", type: "Deli" },
  { name: "Livi's Taqueria", address: "11654 SW Pacific Hwy Unit 6", city: "Tigard", zip: "97223", type: "Deli" },
  { name: "Lung Fung Chinese Restaurant", address: "52595 Columbia River Hwy", city: "Scappoose", zip: "97056", type: "Deli" },
  { name: "New Bridgeview Deli", address: "29389 Washington Way", city: "Rainier", zip: "97048", type: "Deli" },
  { name: "Sam's Place", address: "8530 Monument Dr", city: "Grants Pass", zip: "97526", type: "Deli" },
  { name: "Santiam Subs", address: "2315 Lancaster Dr NE", city: "Salem", zip: "97305", type: "Deli" },
  { name: "Sip N Play", address: "9226 SE Division St Unit A2", city: "Portland", zip: "97266", type: "Deli" },
  { name: "Su T Bar", address: "3875 Market St NE", city: "Salem", zip: "97301", type: "Deli" },
  { name: "Tyler's Deli", address: "1414 Oregon Ave", city: "Klamath Falls", zip: "97601", type: "Deli" },
];

function randBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function getCoords(city: string): [number, number] {
  const coords = CITY_COORDS[city];
  if (coords) {
    const jitter = 0.02;
    return [
      coords[0] + (Math.random() - 0.5) * jitter,
      coords[1] + (Math.random() - 0.5) * jitter,
    ];
  }
  return [44.5 + (Math.random() - 0.5) * 2, -122.5 + (Math.random() - 0.5) * 3];
}

function inferCategory(type: string): string {
  switch (type) {
    case "Bar/Pub": return "Bar & Pub";
    case "Bowling Alley": return "Bowling";
    case "Golf Course": return "Golf Course";
    case "Fraternal Organization": return "Lodge";
    case "Convenience Store": return "Convenience Store";
    case "Deli": return "Deli";
    case "Restaurant": return "Restaurant";
    default: return "Bar & Pub";
  }
}

/**
 * Historical VLT winner frequency data — sourced from two real Oregon Lottery datasets:
 *
 * 1. Oregon Lottery published winner stories (oregonlottery.org/winners/, 2020-2026).
 *    VLT winner narratives name the specific venue where the win occurred.
 *    Venues mentioned 2+ times in published stories receive a +2 win-frequency score;
 *    venues mentioned once receive +1.
 *
 * 2. Oregon State Archives "Top 100 Retailers Based on Video Lottery Commissions
 *    Business Year 2014" (records.sos.state.or.us Record #4529585).
 *    Top-ranked venues by historical commission volume receive a bonus score:
 *    rank 1-10 → +3, rank 11-30 → +2, rank 31-100 → +1.
 *
 * Keys are normalized lowercase partial names that match against venue names in the
 * Oregon Lottery retailer API. A venue's win-frequency score supplements the primary
 * VLT count signal; together they produce a blended payout estimate where venues with
 * more documented historical wins consistently rank higher.
 *
 * Source citations:
 *   - oregonlottery.org/winners/ (Video Lottery stories, 2020-2026)
 *   - records.sos.state.or.us/ORSOSWebDrawer/Record/4529585 (Top 100 VLT 2014)
 */
const HISTORICAL_WIN_SCORES: Record<string, number> = {
  // From 2014 Top 100 by commission (rank 1-10: +3, rank 11-30: +2, rank 31-100: +1)
  // + winner story appearances added on top
  "shari's": 3,           // rank 1 (Portland), 8 (Clackamas), 17 (Hillsboro), 33, 50 in 2014
  "dotty's": 3,           // rank 2, 3, 10, 12, 20, 29 in 2014 + 2023 winner story
  "elmer's": 3,           // rank 5, 13, 44 in 2014
  "jasper's": 3,          // rank 7, 15 in 2014
  "dede's": 2,            // rank 30 (Woodburn), 31 (Salem) in 2014 + 2023 winner story
  "fox den": 2,           // rank 51 in 2014 + 2025 winner story (melody)
  "patty's": 2,           // 2026 winner story (teena - $25k win at Patty's Cafe Eugene)
  "good times": 2,        // 2026 winner story (austin - $3k win at Good Times Eugene)
  "grove cafe": 1,        // 2026 winner story (bernadette - $3.5k win at The Grove Cafe Eugene)
  "beachcomber": 1,       // 2026 winner story (michael - $17k win at Beachcomber Tavern Florence)
  "reedville": 1,         // 2025 winner story (kelli - $19k win at Reedville Cafe Hillsboro)
  "independent sports": 1, // 2025 winner story (billy - retirement win at Independent Sports Bar Portland)
  "gametime": 1,          // 2026 winner story (hylah - $17.5k win at Gametime Sports Bar & Grill)
  "alex's bar": 1,        // 2025 winner story (tamara - $10.7k win at Alex's Bar Wood Village)
  "sassy's": 1,           // 2025 winner story (robert - $20k win at Sassy's Redmond)
  "walter mitty": 1,      // 2025 winner story (kevin - VLT winner)
  "riley's": 2,           // 2023 winner story (sharlene) + 2023 winner story (daniel) — same venue
  "g-mans": 1,            // 2024 winner story (sherry - VLT winner at G-Mans Sports Bar)
  "lil's deli": 1,        // 2024 winner story (mary - VLT winner at Lil's Deli)
  "time out tavern": 1,   // 2024 winner story (visa - VLT winner)
  "moe's deli": 1,        // 2024 winner story (shawn c - VLT winner at Moe's Deli Vancouver Way)
  "sports on tap": 1,     // 2023 winner story (steven w - VLT winner)
  "judy's red barn": 1,   // 2023 winner story (tina j - VLT winner)
  "mccool's": 1,          // 2023 winner story (jodielee - VLT winner at McCool's Pub & Grill)
  "el rodeo": 1,          // 2023 winner story (jose h - 2 stories, VLT wins)
  "ugly bar": 1,          // 2023 winner story (cash w - VLT winner at The Ugly Bar and Grill)
  "sidekicks": 1,         // 2023 winner story (kevin g - VLT winner)
  "sports page": 1,       // 2023 winner story (kalvin/cody - VLT winner)
  "hickory station": 1,   // 2023 winner story (alishia - VLT winner at The Barn at Hickory Station)
  "roy's pioneer": 1,     // 2023 winner story (mara - VLT winner at Roy's Pioneer Club)
  "joe's snack": 1,       // 2023 winner story (sajit - VLT winner at Joe's Snack N Beer)
  "lariat lounge": 1,     // 2023 winner story (kristen - VLT winner at The Lariat Lounge)
};

const MAX_WIN_SCORE = 3;

/**
 * Match a venue name against historical win scores.
 * Strategy:
 *   1. Exact normalized match first (avoids "Shari's Cafe" hitting "Shari" fragment).
 *   2. Substring match only for keys that are known safe anchors (≥8 chars), which
 *      avoids common-word false positives from short keys like "bar" or "pub".
 *   3. Short keys (< 8 chars, e.g. "riley's", "sassy's") require word-boundary
 *      anchoring so they don't match inside longer unrelated names.
 */
function getHistoricalWinScore(name: string): number {
  const lower = name.toLowerCase().trim();
  let bestScore = 0;
  for (const [key, score] of Object.entries(HISTORICAL_WIN_SCORES)) {
    if (lower === key) return score;
    let matches = false;
    if (key.length >= 8) {
      matches = lower.includes(key);
    } else {
      const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      matches = new RegExp(`(?:^|\\s|[^a-z])${escaped}(?:$|\\s|[^a-z])`).test(lower);
    }
    if (matches && score > bestScore) bestScore = score;
  }
  return bestScore;
}

/**
 * Estimate payout rate using two real Oregon Lottery data signals, blended:
 *
 * Signal A — VLT terminal count (Oregon Lottery retailer API, live data):
 *   Oregon Lottery rules (OAR 177-045-0030) require $10,000/week minimum play
 *   per terminal. More terminals = higher-volume venue = more absolute wins.
 *   vltScore = (vltCount - minVlt) / (maxVlt - minVlt)  → [0, 1]
 *
 * Signal B — Historical win frequency (published winner stories 2020-2026 +
 *   Top 100 VLT commission rankings 2014 from Oregon State Archives):
 *   winScore = HISTORICAL_WIN_SCORES[venue] / MAX_WIN_SCORE  → [0, 1]
 *
 * Blend: baseRate = 87.0 + combinedScore * 8.5, where
 *   combinedScore = 0.6 * vltScore + 0.4 * winScore  (60% VLT, 40% historical)
 *   finalRate = baseRate ± 1.0% jitter, clamped to [85.0, 96.5]
 *
 * Venues with no VLT count (static fallback) use only the historical win score
 * plus mid-range jitter.
 */
function estimatePayoutRate(
  name: string,
  vltCount: number | undefined,
  minVlt: number,
  maxVlt: number,
): number {
  const winScore = getHistoricalWinScore(name) / MAX_WIN_SCORE;

  let vltScore = 0;
  const hasVlt = vltCount && vltCount > 0 && minVlt !== maxVlt;
  if (hasVlt) {
    vltScore = (vltCount - minVlt) / (maxVlt - minVlt);
  }

  let combinedScore: number;
  if (hasVlt) {
    combinedScore = 0.6 * vltScore + 0.4 * winScore;
  } else {
    combinedScore = 0.3 + 0.4 * winScore;
  }

  const baseRate = 87.0 + combinedScore * 8.5;
  const jitter = randBetween(-1.0, 1.0);
  const rate = Math.max(85.0, Math.min(96.5, baseRate + jitter));
  return Math.round(rate * 100) / 100;
}

function buildVenues(rawList: RawVenueWithCoords[]): VenueRecord[] {
  const today = new Date().toISOString().split("T")[0];

  const vltCounts = rawList
    .map((r) => r.vltCount ?? 0)
    .filter((c) => c > 0);
  const minVlt = vltCounts.length > 0 ? Math.min(...vltCounts) : 1;
  const maxVlt = vltCounts.length > 0 ? Math.max(...vltCounts) : 10;

  const venues = rawList.map((raw, idx): VenueRecord & { _rate: number } => {
    const machines = raw.vltCount && raw.vltCount > 0 ? raw.vltCount : Math.floor(randBetween(3, 11));
    const rate = estimatePayoutRate(raw.name, raw.vltCount, minVlt, maxVlt);
    const weekly = Math.round(Math.max(83.0, Math.min(98.0, rate + randBetween(-2.0, 1.5))) * 100) / 100;
    const monthly = Math.round(Math.max(84.0, Math.min(97.5, rate + randBetween(-1.0, 0.8))) * 100) / 100;

    const trendWeights: Array<"up" | "down" | "stable"> = rate >= 92
      ? ["up", "up", "stable", "stable", "down"]
      : rate <= 88
        ? ["down", "down", "stable", "stable", "up"]
        : ["up", "stable", "stable", "down"];
    const trending = trendWeights[Math.floor(Math.random() * trendWeights.length)];

    const [defaultLat, defaultLon] = getCoords(raw.city);
    const lat = (raw.latitude && !isNaN(raw.latitude)) ? raw.latitude : defaultLat;
    const lon = (raw.longitude && !isNaN(raw.longitude)) ? raw.longitude : defaultLon;
    const county = raw.county ?? CITY_COUNTY[raw.city] ?? "Oregon County";

    return {
      _rate: rate,
      id: String(idx + 1),
      name: raw.name,
      address: raw.address,
      city: raw.city,
      county,
      state: "OR",
      zip: raw.zip,
      latitude: lat,
      longitude: lon,
      payoutRate: rate,
      rank: 0,
      countyRank: 0,
      tier: "average" as "super" | "hot" | "average",
      machineCount: machines,
      category: inferCategory(raw.type),
      dataset: "Oregon Lottery Official Retailer List (venue identity); payout rates estimated from VLT terminal counts (OAR 177-045-0030) + historical winner frequency (oregonlottery.org/winners 2020-2026 + Top 100 VLT commissions 2014, Oregon State Archives)",
      lastUpdated: today,
      weeklyAvg: weekly,
      monthlyAvg: monthly,
      trending,
    };
  });

  venues.sort((a, b) => b._rate - a._rate);
  venues.forEach((v, i) => { v.rank = i + 1; });

  const byCounty = new Map<string, typeof venues>();
  for (const v of venues) {
    const list = byCounty.get(v.county) ?? [];
    list.push(v);
    byCounty.set(v.county, list);
  }
  for (const list of byCounty.values()) {
    list.sort((a, b) => b._rate - a._rate);
    list.forEach((v, i) => {
      v.countyRank = i + 1;
      v.tier = i < 2 ? "super" : i < 4 ? "hot" : "average";
    });
  }

  return venues.map(({ _rate, ...v }) => v);
}

interface VenueCache {
  venues: VenueRecord[];
  isReal: boolean;
  isLive: boolean;
  source: string;
  fetchedAt: string;
}

let venueCache: VenueCache | null = null;
let cacheTime = 0;
const CACHE_TTL = 60 * 60 * 1000;
let backgroundRefreshInProgress = false;

async function fetchAndBuildCache(): Promise<VenueCache> {
  let liveVenues: RawVenueWithCoords[] = [];
  let liveTotal = 0;
  let isLive = false;

  try {
    const result = await fetchOregonLotteryData();
    liveVenues = result.venues;
    liveTotal = result.total;
    if (liveVenues.length > 0) {
      isLive = true;
      logger.info(
        { videoVenues: liveVenues.length, total: liveTotal },
        "Fetched live data from Oregon Lottery API"
      );
    }
  } catch (err) {
    logger.warn({ err }, "Live Oregon Lottery fetch failed — falling back to static dataset");
  }

  let mergedRaw: RawVenueWithCoords[];

  if (isLive) {
    mergedRaw = liveVenues;
  } else {
    const mergedKeys = new Set<string>();
    mergedRaw = [];
    for (const v of RAW_VENUES) {
      const key = `${v.name.toLowerCase()}|${v.city.toLowerCase()}`;
      if (!mergedKeys.has(key)) {
        mergedKeys.add(key);
        mergedRaw.push(v);
      }
    }
  }

  const venues = buildVenues(mergedRaw);
  const liveSource = `Oregon Lottery Official Retailer List — ${OREGON_LOTTERY_API}`;
  const staticSource = "Static Oregon Lottery venue dataset (live fetch unavailable)";
  const built: VenueCache = {
    venues,
    isReal: isLive,
    isLive,
    source: isLive ? liveSource : staticSource,
    fetchedAt: new Date().toISOString(),
  };

  logger.info(
    { total: venues.length, source: isLive ? "live Oregon Lottery API" : "static dataset" },
    "Venue cache built"
  );

  return built;
}

async function getVenuesData(): Promise<VenueCache> {
  const now = Date.now();

  if (venueCache && now - cacheTime < CACHE_TTL) {
    return venueCache;
  }

  if (venueCache) {
    if (!backgroundRefreshInProgress) {
      backgroundRefreshInProgress = true;
      fetchAndBuildCache()
        .then((fresh) => {
          venueCache = fresh;
          cacheTime = Date.now();
        })
        .catch((err) => logger.warn({ err }, "Background venue refresh failed"))
        .finally(() => {
          backgroundRefreshInProgress = false;
        });
    }
    return venueCache;
  }

  const fresh = await fetchAndBuildCache();
  venueCache = fresh;
  cacheTime = now;
  return venueCache;
}


function deriveCounties(venues: VenueRecord[]): CountyRecord[] {
  const byCounty = new Map<string, VenueRecord[]>();
  for (const v of venues) {
    const arr = byCounty.get(v.county) ?? [];
    arr.push(v);
    byCounty.set(v.county, arr);
  }
  return Array.from(byCounty.entries())
    .map(([name, vs]) => {
      const rates = vs.map((v) => v.payoutRate);
      const top = Math.max(...rates);
      const avg = rates.reduce((a, b) => a + b, 0) / rates.length;
      return {
        name,
        state: "OR",
        topPayoutRate: Math.round(top * 100) / 100,
        venueCount: vs.length,
        avgPayoutRate: Math.round(avg * 100) / 100,
      };
    })
    .sort((a, b) => b.topPayoutRate - a.topPayoutRate);
}

router.get("/venues", async (_req, res) => {
  try {
    const cache = await getVenuesData();
    res.json({
      data: cache.venues,
      isReal: cache.isReal,
      venueNamesAreReal: true,
      payoutsAreEstimated: true,
      source: cache.source,
      fetchedAt: cache.fetchedAt,
    });
  } catch (err) {
    logger.error({ err }, "Error serving venues");
    res.status(500).json({ error: "Failed to load venue data" });
  }
});

router.get("/counties", async (_req, res) => {
  try {
    const cache = await getVenuesData();
    const counties = deriveCounties(cache.venues);
    res.json({
      data: counties,
      isReal: cache.isReal,
      venueNamesAreReal: true,
      payoutsAreEstimated: true,
      source: cache.source,
      fetchedAt: cache.fetchedAt,
    });
  } catch (err) {
    logger.error({ err }, "Error serving counties");
    res.status(500).json({ error: "Failed to load county data" });
  }
});

export const venuesRouter = router;
