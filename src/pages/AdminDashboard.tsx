import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Bus, LogOut, CheckCircle, XCircle, Clock, Users, MapPin, Car } from "lucide-react";
import { motion } from "framer-motion";
import AdminRouteForm from "@/components/AdminRouteForm";
import type { Tables } from "@/integrations/supabase/types";

type Booking = Tables<"bookings">;
type Route = Tables<"routes">;

const AdminDashboard = () => {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState<any[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [showRouteForm, setShowRouteForm] = useState(false);

  const fetchData = async () => {
    const [bookingsRes, routesRes] = await Promise.all([
      supabase
        .from("bookings")
        .select("*, schedules(*, routes(*)), profiles:user_id(full_name, email, student_id)")
        .order("created_at", { ascending: false }),
      supabase.from("routes").select("*").order("name"),
    ]);
    const b = (bookingsRes.data || []) as any[];
    setBookings(b);
    setRoutes(routesRes.data || []);
    setStats({
      total: b.length,
      pending: b.filter((x) => x.status === "pending").length,
      approved: b.filter((x) => x.status === "approved").length,
      rejected: b.filter((x) => x.status === "rejected").length,
    });
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const updateBooking = async (id: string, status: "approved" | "rejected", userId: string, routeName: string) => {
    const { error } = await supabase.from("bookings").update({ status }).eq("id", id);
    if (error) {
      toast.error("Failed: " + error.message);
      return;
    }
    // Send notification to student
    await supabase.from("notifications").insert({
      user_id: userId,
      title: status === "approved" ? "Booking Approved ✅" : "Booking Rejected ❌",
      message: `Your booking for ${routeName} has been ${status}.`,
    });
    toast.success(`Booking ${status}`);
    fetchData();
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  const statusColor = (s: string) => {
    if (s === "approved") return "bg-success text-success-foreground";
    if (s === "rejected") return "bg-destructive text-destructive-foreground";
    return "bg-warning text-warning-foreground";
  };

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between h-16 px-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg gradient-primary flex items-center justify-center">
              <Bus className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="text-lg font-display font-bold text-foreground">KU Transport</span>
          </Link>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="text-xs">Admin</Badge>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-1" /> Logout
            </Button>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-2xl font-display font-bold text-foreground mb-1">Admin Dashboard</h1>
          <p className="text-muted-foreground mb-8">Manage bookings, routes & fleet</p>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total Bookings", value: stats.total, icon: Users, color: "text-foreground" },
            { label: "Pending", value: stats.pending, icon: Clock, color: "text-warning" },
            { label: "Approved", value: stats.approved, icon: CheckCircle, color: "text-success" },
            { label: "Rejected", value: stats.rejected, icon: XCircle, color: "text-destructive" },
          ].map((s) => (
            <Card key={s.label} className="shadow-card">
              <CardContent className="p-4 flex items-center gap-3">
                <s.icon className={`w-8 h-8 ${s.color}`} />
                <div>
                  <p className="text-2xl font-display font-bold text-foreground">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs defaultValue="bookings">
          <TabsList className="mb-6">
            <TabsTrigger value="bookings">Bookings</TabsTrigger>
            <TabsTrigger value="routes">Routes</TabsTrigger>
          </TabsList>

          <TabsContent value="bookings">
            <div className="space-y-3">
              {bookings.length === 0 ? (
                <p className="text-muted-foreground">No bookings yet.</p>
              ) : (
                bookings.map((b) => (
                  <Card key={b.id} className="shadow-card">
                    <CardContent className="p-4">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="font-medium text-foreground">
                              {b.profiles?.full_name || "Unknown"}
                            </p>
                            <Badge className={statusColor(b.status)}>{b.status}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {b.schedules?.routes?.name || "Route"} • {b.travel_date} •{" "}
                            {b.schedules?.departure_time?.slice(0, 5)} • {b.seats} seat(s)
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {b.profiles?.email} {b.profiles?.student_id && `• ${b.profiles.student_id}`} • Payment: {b.payment_method || "N/A"}
                          </p>
                        </div>
                        {b.status === "pending" && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() =>
                                updateBooking(b.id, "approved", b.user_id, b.schedules?.routes?.name || "")
                              }
                            >
                              <CheckCircle className="w-3.5 h-3.5 mr-1" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                updateBooking(b.id, "rejected", b.user_id, b.schedules?.routes?.name || "")
                              }
                            >
                              <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="routes">
            <div className="mb-4">
              <Button onClick={() => setShowRouteForm(true)}>
                <MapPin className="w-4 h-4 mr-1" /> Add Route
              </Button>
            </div>
            <div className="space-y-3">
              {routes.map((r) => (
                <Card key={r.id} className="shadow-card">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-foreground font-display">{r.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {r.origin} → {r.destination} • {r.estimated_duration || "N/A"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Student: {Number(r.fare_student).toLocaleString()} UGX • Staff: {Number(r.fare_staff).toLocaleString()} UGX
                        </p>
                      </div>
                      <Badge variant={r.is_active ? "default" : "secondary"}>
                        {r.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {showRouteForm && (
        <AdminRouteForm
          open={showRouteForm}
          onClose={() => setShowRouteForm(false)}
          onSaved={fetchData}
        />
      )}
    </div>
  );
};

export default AdminDashboard;
