import { DailyFlightLog } from "@/types/documentation";

export const mockDailyFlightLogs: DailyFlightLog[] = [
  {
    id: "LOG-001",
    date: "2024-03-10",
    createdAt: "2024-03-10T08:00:00Z",
    updatedAt: "2024-03-10T18:30:00Z",
    modifier: "Kim Admin",
    morningDuty: "Lee Morning",
    dayDuty: "Park Day",
    eveningDuty: "Choi Evening",
    nightDuty: "Jung Night",
    flightCrews: [
      {
        id: "R-001",
        route: "Gimpo (GMP) -> Jeju (CJU)",
        pic: "Captain Kang",
        sic: "First Officer Lee",
        mechanic: "Mec. Han",
        dispatcher: "Disp. Song"
      },
      {
        id: "R-002",
        route: "Jeju (CJU) -> Gimpo (GMP)",
        pic: "Captain Kang",
        sic: "First Officer Lee",
        mechanic: "Mec. Han",
        dispatcher: "Disp. Song"
      }
    ],
    performance: {
      regularRoutes: "GMP-CJU-GMP Routine shuttle completed.",
      specialNotes: "None.",
      trainingAndEvaluation: "Annual line check for FO Lee completed on R-001."
    },
    weather: {
      departure: "GMP: VFR, CAVOK",
      destination: "CJU: Wind 240/15G25, Light Rain",
      route: "Moderate turbulence reported at FL240 near CJU."
    },
    notams: "CJU RWY 07/25 Closed for maintenance 14:00-15:00 UTC."
  },
  {
    id: "LOG-002",
    date: "2024-03-11",
    createdAt: "2024-03-11T08:00:00Z",
    updatedAt: "2024-03-11T09:15:00Z",
    modifier: "Park Admin",
    morningDuty: "Lee Morning",
    dayDuty: "Park Day",
    eveningDuty: "Choi Evening",
    nightDuty: "Jung Night",
    flightCrews: [
      {
        id: "R-003",
        route: "Gimpo (GMP) -> Incheon (ICN)",
        pic: "Captain Choi",
        sic: "First Officer Jung",
        mechanic: "Mec. Yoon"
      }
    ],
    performance: {
      regularRoutes: "Positioning flight GMP-ICN.",
      specialNotes: "Delayed 30 mins due to slot.",
      trainingAndEvaluation: "None."
    },
    weather: {
      departure: "GMP: Foggy, Vis 500m",
      destination: "ICN: Low Ceiling, OVC005",
      route: "IMC throughout the route."
    },
    notams: "GMP ILS RWY 14R Out of service."
  }
];
