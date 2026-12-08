// 2026-27 bowl season: every bowl and College Football Playoff game (48), plus the Army-Navy Game.
//
// This is the built-in baseline schedule. Game IDs and team IDs are ESPN's, so
// the site can match each game to ESPN's feed for lines, scores and logos.
// Once /api/sync has run, the live data it stores (teams for TBD playoff games,
// kickoff changes, lines, scores) is layered on top of this list.
//
// Row format:
// [espnEventId, kickoffUTC, bowlName, tv, venue, neutralSite,
//  [awayTeamId, awayName, awayAbbr, awayRank], [homeTeamId, homeName, homeAbbr, homeRank],
//  homeSpread, total, note]
//
// homeSpread is from the HOME (second listed) team's side: -7 means the home
// team is favored by 7, +3 means the away team is favored by 3.
// Baseline lines are DraftKings (via ESPN) as of Dec 7, 2026. They are only a
// starting point: the official line for each game is the one locked at
// 12:00 AM Pacific on game day.

const TBD = [null, "TBD", "TBD", 0];

const RAW = [
  ["401874421", "2026-12-12T17:00Z", "Celebration Bowl", "ABC", "Mercedes-Benz Stadium, Atlanta", 1, [2504, "Prairie View A&M", "PV", 0], [2569, "South Carolina State", "SCST", 0], null, null],
  ["401862844", "2026-12-12T20:00Z", "Army-Navy Game", "CBS", "MetLife Stadium, East Rutherford", 1, [2426, "Navy", "NAVY", 0], [349, "Army", "ARMY", 0], 1.5, 37.5],
  ["401874403", "2026-12-15T22:30Z", "Salute to Veterans Bowl", "ESPN", "Cramton Bowl, Montgomery", 1, [338, "Kennesaw State", "KENN", 0], [202, "Tulsa", "TLSA", 0], -7, 53.5],
  ["401874404", "2026-12-16T02:00Z", "Frisco Football Classic", "ESPN", "Ford Center at The Star, Frisco", 1, [2084, "Buffalo", "BUFF", 0], [249, "North Texas", "UNT", 0], -11.5, 58.5],
  ["401932016", "2026-12-17T00:30Z", "San Juan Bowl", "CBSSN", "Hiram Bithorn Stadium, San Juan", 1, [6, "South Alabama", "USA", 0], [278, "Fresno State", "FRES", 0], -6, 55.5],
  ["401874405", "2026-12-18T16:00Z", "Boca Raton Bowl", "ESPN", "Flagler Credit Union Stadium, Boca Raton", 0, [41, "UConn", "CONN", 0], [2226, "Florida Atlantic", "FAU", 0], 3, 65.5],
  ["401874406", "2026-12-18T19:30Z", "Gasparilla Bowl", "ESPN", "Raymond James Stadium, Tampa", 1, [2132, "Cincinnati", "CIN", 0], [333, "Alabama", "ALA", 13], -11.5, 54.5],
  ["401874295", "2026-12-19T01:00Z", "CFP First Round", "ESPN", "LaVell Edwards Stadium, Provo", 0, [84, "Indiana", "IU", 9], [252, "BYU", "BYU", 8], -1.5, 43.5],
  ["401874296", "2026-12-19T17:00Z", "CFP First Round", "ABC/ESPN", "Neyland Stadium, Knoxville", 0, [2294, "Iowa", "IOWA", 11], [2633, "Tennessee", "TENN", 6], -4, 36.5],
  ["401874297", "2026-12-19T20:30Z", "CFP First Round", "TNT", "DKR-Texas Memorial Stadium, Austin", 0, [68, "Boise State", "BOIS", 12], [251, "Texas", "TEX", 5], -20.5, 51.5],
  ["401874298", "2026-12-20T00:30Z", "CFP First Round", "TNT", "Hard Rock Stadium, Miami Gardens", 0, [2641, "Texas Tech", "TTU", 10], [2390, "Miami", "MIA", 7], -6.5, 64.5],
  ["401874407", "2026-12-21T16:00Z", "Myrtle Beach Bowl", "ESPN", "Brooks Stadium, Conway", 1, [2026, "App State", "APP", 0], [2393, "Middle Tennessee", "MTSU", 0], 3.5, 52.5],
  ["401874408", "2026-12-21T19:30Z", "Famous Idaho Potato Bowl", "ESPN", "Albertsons Stadium, Boise", 1, [2711, "Western Michigan", "WMU", 0], [326, "Texas State", "TXST", 0], -8.5, 55.5],
  ["401874409", "2026-12-22T18:30Z", "Puerto Rico Bowl", "ESPN", "Juan Ramon Loubriel Stadium, Bayamon", 1, [48, "Delaware", "DEL", 0], [193, "Miami (OH)", "M-OH", 0], -2.5, 55.5],
  ["401874410", "2026-12-22T22:00Z", "Cure Bowl", "ESPN", "Acrisure Bounce House, Orlando", 1, [2649, "Toledo", "TOL", 0], [290, "Georgia Southern", "GASO", 0], -7.5, 51.5],
  ["401874411", "2026-12-23T01:30Z", "Independence Bowl", "ESPN", "Independence Stadium, Shreveport", 1, [9, "Arizona State", "ASU", 0], [264, "Washington", "WASH", 22], -4.5, 49.5],
  ["401874412", "2026-12-23T19:00Z", "New Orleans Bowl", "ESPN", "Caesars Superdome, New Orleans", 1, [309, "Louisiana", "UL", 0], [55, "Jacksonville State", "JXST", 0], -1.5, 51.5],
  ["401874413", "2026-12-23T22:30Z", "Armed Forces Bowl", "ESPN", "Amon G. Carter Stadium, Fort Worth", 1, [2636, "UTSA", "UTSA", 0], [2005, "Air Force", "AFA", 0], -7, 53.5],
  ["401915245", "2026-12-24T00:30Z", "Poinsettia Bowl", "CW", "Snapdragon Stadium, San Diego", 1, [24, "Stanford", "STAN", 0], [204, "Oregon State", "ORST", 0], -1.5, 65.5],
  ["401874414", "2026-12-24T02:00Z", "Frisco Bowl", "ESPN", "Ford Center at The Star, Frisco", 1, [2335, "Liberty", "LIB", 0], [167, "New Mexico", "UNM", 0], 3, 42.5],
  ["401874415", "2026-12-24T19:30Z", "New Mexico Bowl", "ESPN", "University Stadium, Albuquerque", 1, [2751, "Wyoming", "WYO", 0], [2655, "Tulane", "TULN", 0], 2.5, 45.5],
  ["401874416", "2026-12-25T00:00Z", "Hawai'i Bowl", "ESPN", "Ching Athletics Complex, Honolulu", 1, [21, "San Diego State", "SDSU", 0], [2439, "UNLV", "UNLV", 0], -1.5, 51.5],
  ["401874417", "2026-12-26T17:00Z", "Pinstripe Bowl", "ABC", "Yankee Stadium, Bronx", 1, [258, "Virginia", "UVA", 0], [77, "Northwestern", "NU", 0], -1.5, 42.5],
  ["401874418", "2026-12-26T19:00Z", "Fenway Bowl", "ESPN", "Fenway Park, Boston", 1, [256, "James Madison", "JMU", 0], [221, "Pittsburgh", "PITT", 0], 2.5, 53.5],
  ["401874419", "2026-12-26T20:30Z", "Duke's Mayo Bowl", "ABC", "Bank of America Stadium, Charlotte", 1, [356, "Illinois", "ILL", 0], [153, "North Carolina", "UNC", 0], -4, 48.5],
  ["401874420", "2026-12-26T22:30Z", "68 Ventures Bowl", "ESPN", "Hancock Whitney Stadium, Mobile", 1, [276, "Marshall", "MRSH", 0], [2117, "Central Michigan", "CMU", 0], 2.5, 49.5],
  ["401874422", "2026-12-27T00:30Z", "Cactus Bowl", "ABC", "Mountain America Stadium, Tempe", 1, [135, "Minnesota", "MINN", 0], [2116, "UCF", "UCF", 0], -3, 41.5],
  ["401874423", "2026-12-28T19:00Z", "Military Bowl", "ESPN", "Navy-Marine Corps Memorial Stadium, Annapolis", 1, [349, "Army", "ARMY", 0], [259, "Virginia Tech", "VT", 0], -3.5, 50.5],
  ["401915453", "2026-12-28T22:00Z", "Holiday Bowl", "CW", "Snapdragon Stadium, San Diego", 1, [150, "Duke", "DUKE", 0], [12, "Arizona", "ARIZ", 16], -5.5, 51.5],
  ["401874424", "2026-12-29T19:00Z", "Birmingham Bowl", "ESPN", "Protective Stadium, Birmingham", 1, [151, "East Carolina", "ECU", 0], [2579, "South Carolina", "SC", 0], -11.5, 45.5],
  ["401874425", "2026-12-29T22:30Z", "Pop-Tarts Bowl", "ESPN", "Camping World Stadium, Orlando", 1, [197, "Oklahoma State", "OKST", 0], [228, "Clemson", "CLEM", 0], 2.5, 52.5],
  ["401874426", "2026-12-30T02:00Z", "Alamo Bowl", "ESPN", "Alamodome, San Antonio", 1, [248, "Houston", "HOU", 18], [2483, "Oregon", "ORE", 17], -4, 55.5],
  ["401874427", "2026-12-30T16:30Z", "Gator Bowl", "ESPN", "EverBank Stadium, Jacksonville", 1, [97, "Louisville", "LOU", 0], [2, "Auburn", "AUB", 23], -7, 49.5],
  ["401874428", "2026-12-30T20:00Z", "Music City Bowl", "ESPN", "Nissan Stadium, Nashville", 1, [213, "Penn State", "PSU", 0], [96, "Kentucky", "UK", 24], -3, 46.5],
  ["401874299", "2026-12-31T00:30Z", "CFP Quarterfinal: Fiesta Bowl", "TNT", "State Farm Stadium, Glendale", 1, TBD, [254, "Utah", "UTAH", 2], null, null, "Utah vs. the Texas Tech / Miami winner"],
  ["401874429", "2026-12-31T17:00Z", "ReliaQuest Bowl", "ESPN", "Raymond James Stadium, Tampa", 1, [57, "Florida", "FLA", 19], [158, "Nebraska", "NEB", 0], 3, 47.5],
  ["401874396", "2026-12-31T19:00Z", "Sun Bowl", "CBS", "Sun Bowl, El Paso", 1, [2567, "SMU", "SMU", 0], [26, "UCLA", "UCLA", 15], -4.5, 48.5],
  ["401874430", "2026-12-31T20:45Z", "Las Vegas Bowl", "ESPN", "Allegiant Stadium, Las Vegas", 1, [30, "USC", "USC", 12], [145, "Ole Miss", "MISS", 21], -1.5, 58.5],
  ["401874431", "2027-01-01T00:30Z", "Texas Bowl", "ESPN", "NRG Stadium, Houston", 1, [239, "Baylor", "BAY", 0], [142, "Missouri", "MIZ", 0], -2.5, 44.5],
  ["401874320", "2027-01-01T17:00Z", "CFP Quarterfinal: Cotton Bowl", "TNT", "AT&T Stadium, Arlington", 1, TBD, [87, "Notre Dame", "ND", 3], null, null, "Notre Dame vs. the Iowa / Tennessee winner"],
  ["401874342", "2027-01-01T21:00Z", "CFP Quarterfinal: Peach Bowl", "ABC/ESPN", "Mercedes-Benz Stadium, Atlanta", 1, TBD, [61, "Georgia", "UGA", 1], null, null, "Georgia vs. the Indiana / BYU winner"],
  ["401874321", "2027-01-02T01:00Z", "CFP Quarterfinal: Rose Bowl", "ESPN", "Rose Bowl, Pasadena", 1, TBD, [154, "Wake Forest", "WAKE", 4], null, null, "Wake Forest vs. the Boise State / Texas winner"],
  ["401874432", "2027-01-02T17:00Z", "Citrus Bowl", "ABC", "Camping World Stadium, Orlando", 1, [201, "Oklahoma", "OU", 14], [275, "Wisconsin", "WIS", 25], 5.5, 37.5],
  ["401874433", "2027-01-02T20:30Z", "First Responder Bowl", "ABC", "Gerald J. Ford Stadium, Dallas", 1, [235, "Memphis", "MEM", 0], [2348, "Louisiana Tech", "LT", 0], -2.5, 59.5],
  ["401923399", "2027-01-02T21:30Z", "Arizona Bowl", "CW", "Casino Del Sol Stadium, Tucson", 1, [195, "Ohio", "OHIO", 0], [2449, "North Dakota State", "NDSU", 0], -10, 44.5],
  ["401874395", "2027-01-03T00:30Z", "Liberty Bowl", "ABC", "Simmons Bank Liberty Stadium, Memphis", 1, [66, "Iowa State", "ISU", 0], [99, "LSU", "LSU", 0], -6.5, 52.5],
  ["401874300", "2027-01-15T00:30Z", "CFP Semifinal: Orange Bowl", "TNT", "Hard Rock Stadium, Miami Gardens", 1, TBD, TBD, null, null, "Rose Bowl winner vs. Peach Bowl winner"],
  ["401874301", "2027-01-16T00:30Z", "CFP Semifinal: Sugar Bowl", "ABC/ESPN", "Caesars Superdome, New Orleans", 1, TBD, TBD, null, null, "Cotton Bowl winner vs. Fiesta Bowl winner"],
  ["401874322", "2027-01-26T00:30Z", "CFP National Championship", "ABC", "Allegiant Stadium, Las Vegas", 1, TBD, TBD, null, null, "Orange Bowl winner vs. Sugar Bowl winner"],
];

const team = ([id, name, abbr, rank]) => ({
  id: id ? String(id) : null,
  name,
  abbr,
  rank: rank || null,
});

export const BOWLS = RAW.map(([id, date, bowl, tv, venue, neutral, away, home, spread, total, note]) => ({
  id,
  date,
  bowl,
  tv,
  venue,
  neutral: !!neutral,
  away: team(away),
  home: team(home),
  spread,
  total,
  note: note || "",
}));

export const BASELINE_LINES_AS_OF = "Dec 7, 2026";

// Each team's main color (ESPN's listed primary). Used to tint the pick-share bars.
// Where the primary is black (Army, App State, UCF, Cincinnati, Iowa, Wake Forest) the
// team's second color is used instead, since a faded black bar just looks gray.
export const TEAM_COLORS = {
  2426: "00225b", 2: "002b5c", 6: "00205b", 9: "ffc627", 12: "cc0033", 21: "a6192e", 24: "8c1515",
  26: "2774ae", 30: "9d2235", 41: "0c2340", 48: "00539f", 55: "cc0000", 57: "0021a5",
  61: "ba0c2f", 66: "ae192d", 68: "0033a0", 77: "492f92", 84: "970310", 87: "062340",
  96: "0033a0", 97: "c9001f", 99: "461d76", 135: "5e0a2f", 142: "f1b82d", 145: "13294b",
  150: "00539b", 151: "582c83", 153: "7bafd4", 154: "9e7e38", 158: "e31937", 167: "ba0c2f",
  193: "c41230", 195: "154734", 197: "fe5c00", 201: "990000", 202: "003595", 204: "dc4405",
  213: "061440", 221: "003594", 228: "f56600", 235: "004991", 239: "154734", 248: "c8102e",
  249: "068f33", 251: "af5c37", 252: "0047ba", 254: "be0000", 256: "450084", 258: "232d4b",
  259: "6a2c3e", 264: "33006f", 275: "a00000", 276: "00b140", 278: "b1102b", 290: "041e42",
  309: "ce181e", 326: "501214", 333: "9e1b32", 338: "fdbb30", 349: "d3bc8d", 356: "ff5f05",
  2005: "003594", 2026: "ffcd00", 2084: "005bbb", 2116: "b4a169", 2117: "4c0027", 2132: "e00122",
  2226: "003366", 2294: "fcd116", 2335: "0a254e", 2348: "003087", 2390: "f47423", 2393: "036eb7",
  2439: "cf0a2c", 2449: "01402a", 2483: "00934b", 2504: "582c83", 2567: "a80000", 2569: "7d1315",
  2579: "73000a", 2633: "ff8200", 2636: "0c2340", 2641: "da291c", 2649: "0b2240", 2655: "006747",
  2711: "532e1f", 2751: "492f24",
};
