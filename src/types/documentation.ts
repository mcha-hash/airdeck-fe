export interface DailyFlightLog {
  id: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  modifier: string;
  
  // Duty Personnel
  morningDuty: string;
  dayDuty: string;
  eveningDuty: string;
  nightDuty: string;

  // Flight Crew & Routes
  flightCrews: FlightCrewRoute[];

  // Flight Performance
  performance: {
    regularRoutes: string;
    specialNotes: string;
    trainingAndEvaluation: string;
  };

  // Weather
  weather: {
    departure: string;
    destination: string;
    route: string;
  };

  // NOTAMs
  notams: string;
}

export interface FlightCrewRoute {
  id: string;
  route: string;
  pic: string; // Pilot in Command
  sic: string; // Second in Command
  mechanic?: string;
  dispatcher?: string;
}
