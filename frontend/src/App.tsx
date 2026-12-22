import { Navigate, Route, Routes } from "react-router";
import { ComingSoon } from "./components/ComingSoon";
import { Layout } from "./components/Layout";
import { LoginPage } from "./features/auth/LoginPage";
import { RequireAuth } from "./features/auth/RequireAuth";
import { MonthEntryPage } from "./features/net-worth/MonthEntryPage";
import { NetWorthPage } from "./features/net-worth/NetWorthPage";
import { PositionsPage } from "./features/net-worth/PositionsPage";
import { SettingsPage } from "./features/transactions/SettingsPage";
import { TransactionsPage } from "./features/transactions/TransactionsPage";

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/patrimonio" replace />} />
          <Route path="/patrimonio" element={<NetWorthPage />} />
          <Route path="/patrimonio/posizioni" element={<PositionsPage />} />
          <Route path="/patrimonio/:month" element={<MonthEntryPage />} />
          <Route path="/movimenti" element={<TransactionsPage />} />
          <Route
            path="/movimenti/report"
            element={<ComingSoon title="Report" />}
          />
          <Route path="/impostazioni" element={<SettingsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
