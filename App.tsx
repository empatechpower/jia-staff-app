import React from "react";
import { ActivityIndicator, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { AuthProvider, useAuth } from "./src/lib/auth";
import { LangProvider, useT } from "./src/lib/i18n";
import type { RootStackParamList } from "./src/navigation";
import type { ShopStackParamList } from "./src/navigation.shop";
import type { VendorStackParamList } from "./src/navigation.vendor";
import type { AdminStackParamList } from "./src/navigation.admin";
import type { SalespersonStackParamList } from "./src/navigation.salesperson";
import type { AccountsStackParamList } from "./src/navigation.accounts";
import type { HRStackParamList } from "./src/navigation.hr";
import LoginScreen from "./src/screens/LoginScreen";
import HomeScreen from "./src/screens/HomeScreen";
import StartDayScreen from "./src/screens/StartDayScreen";
import RecordProjectScreen from "./src/screens/RecordProjectScreen";
import MyRecordsScreen from "./src/screens/MyRecordsScreen";
import LeaveRequestScreen from "./src/screens/LeaveRequestScreen";
import LeaveHistoryScreen from "./src/screens/LeaveHistoryScreen";
import LeaveEditScreen from "./src/screens/LeaveEditScreen";
import PettyCashScreen from "./src/screens/PettyCashScreen";
import PettyCashHistoryScreen from "./src/screens/PettyCashHistoryScreen";
import PettyCashEditScreen from "./src/screens/PettyCashEditScreen";
import ShopHomeScreen from "./src/screens/shop/ShopHomeScreen";
import PropertyDetailsScreen from "./src/screens/shop/PropertyDetailsScreen";
import AreaSelectionScreen from "./src/screens/shop/AreaSelectionScreen";
import RoomSelectionScreen from "./src/screens/shop/RoomSelectionScreen";
import SeriesSelectionScreen from "./src/screens/shop/SeriesSelectionScreen";
import ProductSelectionScreen from "./src/screens/shop/ProductSelectionScreen";
import ProductDetailsScreen from "./src/screens/shop/ProductDetailsScreen";
import CartScreen from "./src/screens/shop/CartScreen";
import CheckoutScreen from "./src/screens/shop/CheckoutScreen";
import PaymentSuccessScreen from "./src/screens/shop/PaymentSuccessScreen";
import ProfileScreen from "./src/screens/shop/ProfileScreen";
import VendorOrdersScreen from "./src/screens/vendor/VendorOrdersScreen";
import VendorOrderDetailScreen from "./src/screens/vendor/VendorOrderDetailScreen";
import AdminHomeScreen from "./src/screens/admin/AdminHomeScreen";
import AdminOrderDetailScreen from "./src/screens/admin/AdminOrderDetailScreen";
import SalespersonHomeScreen from "./src/screens/salesperson/SalespersonHomeScreen";
import SalespersonOrderDetailScreen from "./src/screens/salesperson/SalespersonOrderDetailScreen";
import PaymentRequestFormScreen from "./src/screens/salesperson/PaymentRequestFormScreen";
import ChatThreadScreen from "./src/screens/chat/ChatThreadScreen";
import AccountsHomeScreen from "./src/screens/accounts/AccountsHomeScreen";
import AccountsProcessScreen from "./src/screens/accounts/AccountsProcessScreen";
import HRHomeScreen from "./src/screens/hr/HRHomeScreen";
import HRStaffFormScreen from "./src/screens/hr/HRStaffFormScreen";
import HRProjectFormScreen from "./src/screens/hr/HRProjectFormScreen";
import { ShopProvider } from "./src/lib/shop";
import { colors, brand } from "./src/lib/theme";

const Stack = createNativeStackNavigator<RootStackParamList>();
const ShopStack = createNativeStackNavigator<ShopStackParamList>();
const VendorStack = createNativeStackNavigator<VendorStackParamList>();
const AdminStack = createNativeStackNavigator<AdminStackParamList>();
const SalespersonStack = createNativeStackNavigator<SalespersonStackParamList>();
const AccountsStack = createNativeStackNavigator<AccountsStackParamList>();
const HRStack = createNativeStackNavigator<HRStackParamList>();

// Routed by role (src/lib/role.ts), not by which screen the person happens to open —
// a customer account never sees the staff stack's screens and vice versa.
function StaffStack() {
  const { t } = useT();
  return (
    <Stack.Navigator screenOptions={{ headerTintColor: colors.text, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="Home" component={HomeScreen} options={{ title: "JIA Staff", headerBackVisible: false }} />
      <Stack.Screen name="StartDay" component={StartDayScreen} options={{ title: t("startMyDay") }} />
      <Stack.Screen name="RecordProject" component={RecordProjectScreen} options={{ title: t("recordProject") }} />
      <Stack.Screen name="MyRecords" component={MyRecordsScreen} options={{ title: t("myRecords") }} />
      <Stack.Screen name="LeaveRequest" component={LeaveRequestScreen} options={{ title: t("leaveRequest") }} />
      <Stack.Screen name="LeaveHistory" component={LeaveHistoryScreen} options={{ title: t("leaveHistory") }} />
      <Stack.Screen name="LeaveEdit" component={LeaveEditScreen} options={{ title: t("editLeaveApplication") }} />
      <Stack.Screen name="PettyCash" component={PettyCashScreen} options={{ title: t("pettyCash") }} />
      <Stack.Screen name="PettyCashHistory" component={PettyCashHistoryScreen} options={{ title: t("pcHistory") }} />
      <Stack.Screen name="PettyCashEdit" component={PettyCashEditScreen} options={{ title: t("pcEdit") }} />
    </Stack.Navigator>
  );
}

function ShopRootStack() {
  return (
    <ShopProvider>
      <ShopStack.Navigator screenOptions={{ headerTintColor: brand.text, contentStyle: { backgroundColor: brand.cream } }}>
        <ShopStack.Screen name="ShopHome" component={ShopHomeScreen} options={{ title: "JIA Ideas", headerShown: false }} />
        <ShopStack.Screen name="PropertyDetails" component={PropertyDetailsScreen} options={{ title: "New Project" }} />
        <ShopStack.Screen name="AreaSelection" component={AreaSelectionScreen} options={{ title: "New Project" }} />
        <ShopStack.Screen name="RoomSelection" component={RoomSelectionScreen} options={{ title: "New Project" }} />
        <ShopStack.Screen name="SeriesSelection" component={SeriesSelectionScreen} options={{ title: "New Project" }} />
        <ShopStack.Screen name="ProductSelection" component={ProductSelectionScreen} options={{ title: "New Project" }} />
        <ShopStack.Screen name="ProductDetails" component={ProductDetailsScreen} options={{ title: "Configure" }} />
        <ShopStack.Screen name="Cart" component={CartScreen} options={{ title: "Cart" }} />
        <ShopStack.Screen name="Checkout" component={CheckoutScreen} options={{ title: "Checkout" }} />
        <ShopStack.Screen name="PaymentSuccess" component={PaymentSuccessScreen} options={{ title: "Order Placed", headerBackVisible: false }} />
        <ShopStack.Screen name="Profile" component={ProfileScreen} options={{ title: "My Profile" }} />
      </ShopStack.Navigator>
    </ShopProvider>
  );
}

function VendorRootStack() {
  return (
    <VendorStack.Navigator screenOptions={{ headerTintColor: colors.text, contentStyle: { backgroundColor: colors.bg } }}>
      <VendorStack.Screen name="VendorOrders" component={VendorOrdersScreen} options={{ title: "Assigned Orders", headerBackVisible: false }} />
      <VendorStack.Screen name="VendorOrderDetail" component={VendorOrderDetailScreen} options={{ title: "Order Details" }} />
      <VendorStack.Screen name="StartDay" component={StartDayScreen} options={{ title: "Start My Day" }} />
      <VendorStack.Screen name="RecordProject" component={RecordProjectScreen} options={{ title: "Record Project" }} />
    </VendorStack.Navigator>
  );
}

function AdminRootStack() {
  return (
    <AdminStack.Navigator screenOptions={{ headerTintColor: colors.text, contentStyle: { backgroundColor: colors.bg } }}>
      <AdminStack.Screen name="AdminHome" component={AdminHomeScreen} options={{ title: "Admin Portal", headerBackVisible: false }} />
      <AdminStack.Screen name="AdminOrderDetail" component={AdminOrderDetailScreen} options={{ title: "Order Details" }} />
      <AdminStack.Screen name="ChatThread" component={ChatThreadScreen} options={({ route }) => ({ title: route.params.userName })} />
      <AdminStack.Screen name="StartDay" component={StartDayScreen} options={{ title: "Start My Day" }} />
      <AdminStack.Screen name="RecordProject" component={RecordProjectScreen} options={{ title: "Record Project" }} />
    </AdminStack.Navigator>
  );
}

function SalespersonRootStack() {
  return (
    <SalespersonStack.Navigator screenOptions={{ headerTintColor: colors.text, contentStyle: { backgroundColor: colors.bg } }}>
      <SalespersonStack.Screen name="SalespersonHome" component={SalespersonHomeScreen} options={{ title: "Sales Portal", headerBackVisible: false }} />
      <SalespersonStack.Screen name="SalespersonOrderDetail" component={SalespersonOrderDetailScreen} options={{ title: "Order Details" }} />
      <SalespersonStack.Screen name="PaymentRequestForm" component={PaymentRequestFormScreen} options={{ title: "Payment Request" }} />
      <SalespersonStack.Screen name="ChatThread" component={ChatThreadScreen} options={({ route }) => ({ title: route.params.userName })} />
      <SalespersonStack.Screen name="StartDay" component={StartDayScreen} options={{ title: "Start My Day" }} />
      <SalespersonStack.Screen name="RecordProject" component={RecordProjectScreen} options={{ title: "Record Project" }} />
    </SalespersonStack.Navigator>
  );
}

function AccountsRootStack() {
  return (
    <AccountsStack.Navigator screenOptions={{ headerTintColor: colors.text, contentStyle: { backgroundColor: colors.bg } }}>
      <AccountsStack.Screen name="AccountsHome" component={AccountsHomeScreen} options={{ title: "Accounts Portal", headerBackVisible: false }} />
      <AccountsStack.Screen name="AccountsProcess" component={AccountsProcessScreen} options={{ title: "Process Payment" }} />
      <AccountsStack.Screen name="StartDay" component={StartDayScreen} options={{ title: "Start My Day" }} />
      <AccountsStack.Screen name="RecordProject" component={RecordProjectScreen} options={{ title: "Record Project" }} />
    </AccountsStack.Navigator>
  );
}

function HRRootStack() {
  return (
    <HRStack.Navigator screenOptions={{ headerTintColor: colors.text, contentStyle: { backgroundColor: colors.bg } }}>
      <HRStack.Screen name="HRHome" component={HRHomeScreen} options={{ title: "HR Portal", headerBackVisible: false }} />
      <HRStack.Screen name="HRStaffForm" component={HRStaffFormScreen} options={({ route }) => ({ title: route.params?.staff ? "Staff Details" : "Create New Staff" })} />
      <HRStack.Screen name="HRProjectForm" component={HRProjectFormScreen} options={({ route }) => ({ title: route.params?.project ? "Project Details" : "Create Project" })} />
      <HRStack.Screen name="StartDay" component={StartDayScreen} options={{ title: "Start My Day" }} />
      <HRStack.Screen name="RecordProject" component={RecordProjectScreen} options={{ title: "Record Project" }} />
    </HRStack.Navigator>
  );
}

function Root() {
  const { loading, signedIn, isStaff, role } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (!signedIn) return <LoginScreen />;
  if (role === "vendor") return <VendorRootStack />;
  if (role === "admin") return <AdminRootStack />;
  if (role === "salesperson") return <SalespersonRootStack />;
  if (role === "accounts") return <AccountsRootStack />;
  if (role === "hr") return <HRRootStack />;
  return isStaff ? <StaffStack /> : <ShopRootStack />;
}

export default function App() {
  return (
    <LangProvider>
      <AuthProvider>
        <NavigationContainer>
          <Root />
          <StatusBar style="dark" />
        </NavigationContainer>
      </AuthProvider>
    </LangProvider>
  );
}
