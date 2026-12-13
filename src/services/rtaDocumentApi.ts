import axios from "axios";
import type { RtaDocument } from "../types/RtaDocument";

const API_URL = "https://fleetmaster-server.onrender.com/api/rta-documents";

export interface ReminderRunSiteDetail {
  site: string;
  engineer: string;
  vehicles: number;
  alerts: number;
  status: string;
}

export interface ReminderRunSummary {
  totalVehicles: number;
  totalAlerts: number;
  emailsSent: number;
  failedEmails: number;
  skipped: number;
  duplicates?: number;
  errors: string[];
  siteDetails: ReminderRunSiteDetail[];
}

// Get All
export const getRtaDocuments = async (): Promise<RtaDocument[]> => {
  const response = await axios.get(API_URL);
  return response.data;
};

// Manually trigger the "send reminder emails to every engineer + summary
// to admin" run - the same process the 8 AM cron job runs. The server runs
// it in the background (it can take a minute or more), so this starts it
// and then checks every few seconds until it is finished.
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const sendRtaReminders = async (): Promise<ReminderRunSummary> => {
  try {
    await axios.post(`${API_URL}/send-reminders`);
  } catch (err) {
    // 409 = a run is already going (e.g. another admin clicked it): just
    // wait for that one instead of failing.
    if (!(axios.isAxiosError(err) && err.response?.status === 409)) {
      throw err;
    }
  }

  const deadline = Date.now() + 15 * 60 * 1000;

  while (Date.now() < deadline) {
    await wait(3000);

    const { data } = await axios.get(`${API_URL}/reminder-status`);

    if (!data.running) {
      if (data.error) throw new Error(data.error);
      if (data.summary) return data.summary as ReminderRunSummary;
    }
  }

  throw new Error("Reminder run is taking too long");
};

// Add
export const addRtaDocument = async (
  data: RtaDocument
): Promise<RtaDocument> => {
  const response = await axios.post(API_URL, data);
  return response.data;
};

// Update
export const updateRtaDocument = async (
  id: number,
  data: RtaDocument
): Promise<RtaDocument> => {
  const response = await axios.put(`${API_URL}/${id}`, data);
  return response.data;
};

// Delete
export const deleteRtaDocument = async (
  id: number
): Promise<void> => {
  await axios.delete(`${API_URL}/${id}`);
};