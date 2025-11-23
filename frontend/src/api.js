import axios from "axios";

const api = axios.create({
  baseURL: "",
});

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    localStorage.setItem("q_token", token);
  } else {
    delete api.defaults.headers.common["Authorization"];
    localStorage.removeItem("q_token");
  }
}

const saved = localStorage.getItem("q_token");
if (saved) setAuthToken(saved);

export default api;
