import { createBrowserRouter } from "react-router-dom";
import { RequireAuth } from "./modules/auth/components/RequireAuth";
import { HostLayout } from "./layouts/HostLayout";
import { PublicLayout } from "./layouts/PublicLayout";
import { LoginPage } from "./modules/auth/pages/LoginPage";
import { RegisterPage } from "./modules/auth/pages/RegisterPage";
import { EventsListPage } from "./modules/events/pages/EventsListPage";
import { EventDetailPage } from "./modules/events/pages/EventDetailPage";
import { InvitePage } from "./modules/invite/pages/InvitePage";

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
      { path: "/invite/:token", element: <InvitePage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <HostLayout />,
        children: [
          { path: "/events", element: <EventsListPage /> },
          { path: "/events/:id", element: <EventDetailPage /> },
        ],
      },
    ],
  },
]);
