import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { brand } from "../../lib/theme";
import { useShop } from "../../lib/shop";
import type { ShopStackParamList } from "../../navigation.shop";
import { OptionSection, PrimaryButton, RadioPill, Swatch } from "../../components/shop/ui";
import {
  EMPTY_CONFIG,
  SIDE_PANEL_OPTIONS,
  calculatePrices,
  cleanLength,
  doorOptionsForWidth,
  extractNumber,
  isAluminiumDoor,
  isTimberDoor,
  type ProductConfig,
} from "../../lib/productConfig";

type Props = NativeStackScreenProps<ShopStackParamList, "ProductDetails">;

const INTERNAL_COLORS = ["Light", "Dark"];
const ALUMINIUM_FRAME_COLORS = ["Black", "White"];

// Full port of the web app's ProductDetailsPage.tsx configurator: every option
// row's visibility, the live price formula, the "complete" validation gating
// Add to Cart, and the add-to-cart payload are all ported logic-for-logic (see
// the extraction this was built from). Known, deliberate differences from the
// web source:
//  - No photo gallery / lightbox — only the type's own thumbnail is shown. The
//    web page's gallery is 6 hardcoded placeholder stock photos anyway, not
//    real product photography, so nothing real is lost by dropping it here.
//  - cartPayload().numlock: the web app sends `Number(cfg.numberOfLocks) ?? ""`,
//    which is NaN (not "") whenever numberOfLocks is null, because `NaN ?? ""`
//    doesn't catch NaN. Fixed here to send "" when there are no locks, instead
//    of porting that bug forward.
//  - "Add to cart" always targets the room the customer picked back in Room
//    Selection and returns there afterwards (the web app's handleConfirmAdd
//    path). The web app's alternate path — reassign to a different room via a
//    room-picker modal, then land on the Cart page — isn't built yet because
//    there's no Cart screen in this app yet; that's Phase 4.
export default function ProductDetailsScreen({ route, navigation }: Props) {
  const { productId: typeId, productCode } = route.params;
  const { selectedArea, selectedSeriesId, propertyInfo, selectedRoomId, selectedRoomName } = useShop();

  const isKitchenProduct = selectedArea === "kitchen";
  const isTopHungSeries = selectedSeriesId === "top-hung-cabinet";
  const isLShapeProduct = productCode === "w22" || productCode === "w23";

  const [loading, setLoading] = useState(true);
  const [colors, setColors] = useState<any[]>([]);
  const [handleDesignList, setHandleDesignList] = useState<any[]>([]);
  const [aluminiumList, setAluminiumList] = useState<any[]>([]);
  const [type, setType] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [cfg, setCfg] = useState<ProductConfig>(EMPTY_CONFIG);
  const [openSection, setOpenSection] = useState<string | null>("internal-color");
  const [showCartModal, setShowCartModal] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.shop.portfolio.laminateColor(),
      api.shop.products.getHandleDesign(),
      api.shop.products.getAluminiumFinishing(),
    ])
      .then(([colorRes, handleRes, aluminiumRes]: any[]) => {
        setColors(colorRes?.response?.results ?? []);
        setHandleDesignList(handleRes?.response?.results ?? []);
        setAluminiumList(aluminiumRes?.response?.results ?? []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const typeReq = isKitchenProduct
      ? api.shop.series.getKitchenType(selectedSeriesId).then((res: any) => ({
          response: { results: (res?.response?.results ?? []).find((t: any) => t._id === typeId) },
        }))
      : api.shop.products.getTypeById(typeId);
    const productsReq = isKitchenProduct
      ? api.shop.products.getKitchenProducts(typeId)
      : api.shop.products.getProducts(typeId);

    Promise.all([typeReq, productsReq])
      .then(([typeRes, productsRes]: any[]) => {
        if (!active) return;
        setType(typeRes?.response?.results ?? null);
        setProducts(productsRes?.response?.results ?? []);
      })
      .catch(() => {
        if (active) {
          setType(null);
          setProducts([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [typeId, isKitchenProduct, selectedSeriesId]);

  useEffect(() => {
    if (cfg.doorOption === "No Door") {
      setCfg((p) => ({ ...p, handleDesign: null, handleColor: null }));
    }
  }, [cfg.doorOption]);

  const drawerCount = isKitchenProduct ? type?.drawers ?? 0 : 0;
  const isDrawerProduct = drawerCount > 0;
  const isKitchenSingleDoor = isKitchenProduct && type?.door_type === "single";

  const productWidth = useMemo(() => {
    if (isKitchenProduct) {
      const widths = Array.from(
        new Set(products.map((p: any) => Number(p.width)).filter((n) => !Number.isNaN(n))),
      );
      widths.sort((a, b) => a - b);
      return widths.map((w) => `${w}mm`);
    }
    const lens = Array.from(
      new Set(
        products
          .map((p: any) => Number(String(p.length ?? "").replace(/^L/, "")))
          .filter((n) => !Number.isNaN(n)),
      ),
    );
    lens.sort((a, b) => a - b);
    return lens.map((n) => String(n));
  }, [products, isKitchenProduct]);

  const lengthData = useMemo(() => {
    if (!cfg.width || !products.length) return null;
    const item = products.find((p: any) =>
      isKitchenProduct
        ? extractNumber(p?.width) === extractNumber(cfg.width)
        : extractNumber(p?.length) === extractNumber(cfg.width),
    );
    return cleanLength(item);
  }, [cfg.width, products, isKitchenProduct]);

  const selectedKitchenProduct = isKitchenProduct
    ? cfg.width
      ? products.find((p: any) => `${p.width}mm` === cfg.width)
      : products.find((p: any) => `${p.width}mm` === productWidth[0])
    : null;

  const prices = useMemo(() => {
    if (!type || (!isKitchenProduct && !lengthData)) return { original: 0, discounted: 0 };
    return calculatePrices({ cfg, type, lengthData, isKitchenProduct, drawerCount, selectedKitchenProduct });
  }, [cfg, type, lengthData, isKitchenProduct, drawerCount, selectedKitchenProduct]);

  const minPrices = useMemo(() => {
    if (isKitchenProduct || !products.length) return { original: 0, discounted: 0 };
    let minOriginal = Infinity;
    let minDiscounted = Infinity;
    for (const item of products) {
      const cleaned = cleanLength(item);
      if (!cleaned) continue;
      const origCandidates = [cleaned.withDoor15, cleaned.withoutDoor15].filter((v) => v > 0);
      const discCandidates = [cleaned.withDoor20, cleaned.withoutDoor20].filter((v) => v > 0);
      if (origCandidates.length) minOriginal = Math.min(minOriginal, ...origCandidates);
      if (discCandidates.length) minDiscounted = Math.min(minDiscounted, ...discCandidates);
    }
    return {
      original: minOriginal === Infinity ? 0 : minOriginal,
      discounted: minDiscounted === Infinity ? 0 : minDiscounted,
    };
  }, [products, isKitchenProduct]);

  const showingMinPrice = isKitchenProduct ? !cfg.width : !lengthData || !type;
  const displayPrices = !isKitchenProduct && showingMinPrice ? minPrices : prices;

  const showDoorSection = !isKitchenProduct && !isLShapeProduct;
  const showCasement = isKitchenProduct && isKitchenSingleDoor;
  const showKitchenBlum = isKitchenProduct && isDrawerProduct && !isTopHungSeries;
  const showSidePanel = !isKitchenProduct && !isTopHungSeries && !isLShapeProduct;
  const showDrawerLock = !isKitchenProduct && type?.drawer === true;
  const showLed = !isKitchenProduct && type?.ledLight === true;
  const showWardrobeBlum = !isKitchenProduct && type?.drawer === true;

  const doorOptions = doorOptionsForWidth(cfg.width);
  const isAluminium = isAluminiumDoor(cfg.doorOption);
  const isTimber = isTimberDoor(cfg.doorOption);
  const showAluminiumColor = isAluminium;
  const showAluminiumFinish = isAluminium && !!cfg.aluminiumFrameColor;
  const showHandleDesign = isTimber;
  const showHandleColor = isTimber && !!cfg.handleDesign;
  const selectedHandle = handleDesignList.find((h: any) => h._id === cfg.handleDesign);

  const isDoorComplete = (() => {
    if (isLShapeProduct) return true;
    if (!cfg.doorOption) return false;
    if (cfg.doorOption === "No Door") return true;
    if (isTimberDoor(cfg.doorOption)) return !!cfg.handleDesign && !!cfg.handleColor;
    if (isAluminiumDoor(cfg.doorOption)) return !!cfg.aluminiumFrameColor && !!cfg.aluminiumDoorFinishing;
    return !!cfg.doorOption;
  })();

  const hasLocks = cfg.numberOfLocks != null && cfg.numberOfLocks !== "";

  const complete: Record<string, boolean> = {
    "internal-color": !!cfg.internalColor,
    "external-color": !!cfg.externalColor,
    width: !!cfg.width,
    door: isKitchenProduct ? true : isDoorComplete,
    "kitchen-casement": !showCasement || !!cfg.kitchenCasementDoorOpening,
    "kitchen-blum": !showKitchenBlum || !!cfg.blumRunnerUpgrade,
    "side-panel": !showSidePanel || !!cfg.sidePanel,
    "drawer-lock": !showDrawerLock ? true : cfg.addLock === "No" ? true : hasLocks,
    ledStrip: !showLed ? true : !!cfg.ledStrip,
    "blum-runner": !showWardrobeBlum ? true : !!cfg.blumRunnerUpgrade,
  };
  const isFormValid = Object.values(complete).every(Boolean);

  function set<K extends keyof ProductConfig>(key: K) {
    return (value: ProductConfig[K]) => setCfg((p) => ({ ...p, [key]: value }));
  }

  function toggle(id: string) {
    setOpenSection((prev) => (prev === id ? null : id));
  }

  function selectWidth(w: string) {
    const matched = products.find((p: any) => (isKitchenProduct ? `${p.width}mm` === w : p.length === `L${w}`));
    setCfg((p) => ({ ...p, width: w, width_id: matched?._id ?? null, doorOption: null, kitchenCasementDoorOpening: null }));
  }

  function setAddLock(v: "Yes" | "No") {
    setCfg((p) => ({ ...p, addLock: v, numberOfLocks: v === "No" ? null : p.numberOfLocks }));
  }

  function selectHandle(h: any) {
    setCfg((p) => ({ ...p, handleDesign: h._id, handleColor: null }));
  }

  function cartPayload() {
    return {
      aluminium_frame_color: cfg.aluminiumFrameColor ?? "",
      blum_runner_upgrade: cfg.blumRunnerUpgrade ?? "",
      cost: prices.original,
      door_type: cfg.doorOption ?? "",
      drawer_lock: cfg.addLock ?? "",
      external_color: cfg.externalColor ?? "",
      handle_color: cfg.handleColor ?? "",
      handle_design: cfg.handleDesign ?? "",
      internal_color: cfg.internalColor ?? "",
      item: cfg.width_id ?? "",
      led_light: cfg.ledStrip ?? "",
      numlock: cfg.numberOfLocks ? Number(cfg.numberOfLocks) : "",
      project_cart: propertyInfo?.projectId ?? "",
      remarks: cfg.remarks,
      side_panel: cfg.sidePanel ?? "",
      selected_aluminium_door_type: cfg.aluminiumDoorFinishing ?? "",
      discount_rate: 0,
      type: typeId,
    };
  }

  function kitchenCartPayload() {
    return {
      blum_runner_upgrade: cfg.blumRunnerUpgrade ?? "",
      cost: prices.original,
      external_color: cfg.externalColor ?? "",
      internal_color: cfg.internalColor ?? "",
      item: cfg.width_id ?? "",
      project_cart: propertyInfo?.projectId ?? "",
      remarks: cfg.remarks,
      kitchen_casement_door_opening: cfg.kitchenCasementDoorOpening ?? "",
    };
  }

  async function handleConfirmAdd() {
    if (saving) return;
    setSaving(true);
    setCartError(null);
    try {
      if (isKitchenProduct) {
        await api.shop.cart.addKitchen({ ...kitchenCartPayload(), room: selectedRoomId });
      } else {
        await api.shop.cart.add({ ...cartPayload(), room: selectedRoomId });
      }
      setShowCartModal(false);
      setShowSuccess(true);
    } catch {
      setCartError("Failed to add to cart. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const headerImageUri = type?.photoLightSmall
    ? `https:${type.photoLightSmall}`
    : type?.sketchBig
      ? `https:${type.sketchBig}`
      : null;

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={brand.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          {headerImageUri ? (
            <Image source={{ uri: headerImageUri }} style={styles.headerImage} resizeMode="contain" />
          ) : (
            <View style={styles.headerImagePlaceholder} />
          )}
          <View style={styles.headerInfo}>
            <Text style={styles.headerCode}>Type {productCode}</Text>
            <Text style={styles.headerPrice}>
              {showingMinPrice && !isKitchenProduct ? "From " : ""}${displayPrices.discounted.toFixed(2)}
            </Text>
            {displayPrices.discounted !== displayPrices.original && (
              <Text style={styles.headerOriginal}>${displayPrices.original.toFixed(2)}</Text>
            )}
          </View>
        </View>

        <OptionSection
          title="Interior Color"
          value={cfg.internalColor ?? undefined}
          complete={complete["internal-color"]}
          open={openSection === "internal-color"}
          onToggle={() => toggle("internal-color")}
        >
          <View style={styles.pillRow}>
            {INTERNAL_COLORS.map((c) => (
              <RadioPill key={c} label={c} selected={cfg.internalColor === c} onPress={() => set("internalColor")(c)} />
            ))}
          </View>
        </OptionSection>

        <OptionSection
          title="External Laminate Color"
          value={colors.find((c) => c._id === cfg.externalColor)?.colorDisplayName}
          complete={complete["external-color"]}
          open={openSection === "external-color"}
          onToggle={() => toggle("external-color")}
        >
          <View style={styles.swatchRow}>
            {colors.map((c) => (
              <Swatch
                key={c._id}
                label={c.colorDisplayName}
                sublabel={c.productCode}
                imageUri={c.sample ? `https:${c.sample}` : undefined}
                selected={cfg.externalColor === c._id}
                onPress={() => set("externalColor")(c._id)}
              />
            ))}
          </View>
        </OptionSection>

        <OptionSection
          title="Width"
          value={cfg.width ?? undefined}
          complete={complete.width}
          open={openSection === "width"}
          onToggle={() => toggle("width")}
        >
          <View style={styles.pillRow}>
            {productWidth.map((w) => (
              <RadioPill key={w} label={w} selected={cfg.width === w} onPress={() => selectWidth(w)} />
            ))}
          </View>
          {productWidth.length === 0 && <Text style={styles.emptyNote}>No widths available for this product yet.</Text>}
        </OptionSection>

        {showCasement && (
          <OptionSection
            title="Casement Door Opening"
            value={cfg.kitchenCasementDoorOpening ?? undefined}
            complete={complete["kitchen-casement"]}
            open={openSection === "kitchen-casement"}
            onToggle={() => toggle("kitchen-casement")}
          >
            <View style={styles.pillRow}>
              {["Left", "Right"].map((o) => (
                <RadioPill
                  key={o}
                  label={o}
                  selected={cfg.kitchenCasementDoorOpening === o}
                  onPress={() => set("kitchenCasementDoorOpening")(o)}
                />
              ))}
            </View>
          </OptionSection>
        )}

        {showKitchenBlum && (
          <OptionSection
            title="Blum Runner Upgrade"
            value={cfg.blumRunnerUpgrade ?? undefined}
            complete={complete["kitchen-blum"]}
            open={openSection === "kitchen-blum"}
            onToggle={() => toggle("kitchen-blum")}
          >
            <View style={styles.pillRow}>
              <RadioPill label={`Yes: +$${50 * drawerCount}`} selected={cfg.blumRunnerUpgrade === "Yes"} onPress={() => set("blumRunnerUpgrade")("Yes")} />
              <RadioPill label="No" selected={cfg.blumRunnerUpgrade === "No"} onPress={() => set("blumRunnerUpgrade")("No")} />
            </View>
          </OptionSection>
        )}

        {showDoorSection && (
          <OptionSection
            title="Select Door"
            value={cfg.doorOption ?? undefined}
            complete={complete.door}
            open={openSection === "door"}
            onToggle={() => toggle("door")}
          >
            <View style={styles.pillRow}>
              {doorOptions.map((o) => (
                <RadioPill key={o} label={o} selected={cfg.doorOption === o} onPress={() => set("doorOption")(o)} />
              ))}
            </View>

            {showAluminiumColor && (
              <View>
                <Text style={styles.subLabel}>Aluminium Door Frame Color</Text>
                <View style={styles.pillRow}>
                  {ALUMINIUM_FRAME_COLORS.map((c) => (
                    <RadioPill key={c} label={c} selected={cfg.aluminiumFrameColor === c} onPress={() => set("aluminiumFrameColor")(c)} />
                  ))}
                </View>
              </View>
            )}

            {showAluminiumFinish && (
              <View>
                <Text style={styles.subLabel}>Aluminium Door Finishing</Text>
                <View style={styles.pillRow}>
                  {aluminiumList.map((f: any) => (
                    <RadioPill
                      key={f._id}
                      label={f.name}
                      selected={cfg.aluminiumDoorFinishing === f._id}
                      onPress={() => set("aluminiumDoorFinishing")(f._id)}
                    />
                  ))}
                </View>
              </View>
            )}

            {showHandleDesign && (
              <View>
                <Text style={styles.subLabel}>Handle Design</Text>
                <View style={styles.swatchRow}>
                  {handleDesignList.map((h: any) => (
                    <Swatch
                      key={h._id}
                      label={h.name}
                      imageUri={h.image ? `https:${h.image}` : undefined}
                      selected={cfg.handleDesign === h._id}
                      onPress={() => selectHandle(h)}
                    />
                  ))}
                </View>
              </View>
            )}

            {showHandleColor && (
              <View>
                <Text style={styles.subLabel}>Handle Design Color</Text>
                <View style={styles.pillRow}>
                  {(selectedHandle?.color ?? []).map((c: string) => (
                    <RadioPill key={c} label={c} selected={cfg.handleColor === c} onPress={() => set("handleColor")(c)} />
                  ))}
                </View>
              </View>
            )}
          </OptionSection>
        )}

        {showSidePanel && (
          <OptionSection
            title="Side Panel"
            value={SIDE_PANEL_OPTIONS.find((o) => o.id === cfg.sidePanel)?.label}
            complete={complete["side-panel"]}
            open={openSection === "side-panel"}
            onToggle={() => toggle("side-panel")}
          >
            <View style={styles.pillRow}>
              {SIDE_PANEL_OPTIONS.map((o) => (
                <RadioPill key={o.id} label={o.label} selected={cfg.sidePanel === o.id} onPress={() => set("sidePanel")(o.id)} />
              ))}
            </View>
          </OptionSection>
        )}

        {showDrawerLock && (
          <OptionSection
            title="Add Drawer Lock"
            value={cfg.addLock === "Yes" ? `Yes (${cfg.numberOfLocks ?? "-"})` : cfg.addLock ?? undefined}
            complete={complete["drawer-lock"]}
            open={openSection === "drawer-lock"}
            onToggle={() => toggle("drawer-lock")}
          >
            <View style={styles.pillRow}>
              <RadioPill label="Yes" selected={cfg.addLock === "Yes"} onPress={() => setAddLock("Yes")} />
              <RadioPill label="No" selected={cfg.addLock === "No"} onPress={() => setAddLock("No")} />
            </View>
            {cfg.addLock === "Yes" && (
              <View style={styles.pillRow}>
                {Array.from({ length: type?.numberOfDrawers || 0 }, (_, i) => String(i + 1)).map((n) => (
                  <RadioPill key={n} label={n} selected={cfg.numberOfLocks === n} onPress={() => set("numberOfLocks")(n)} />
                ))}
              </View>
            )}
          </OptionSection>
        )}

        {showLed && (
          <OptionSection
            title="LED Strip"
            value={cfg.ledStrip ?? undefined}
            complete={complete.ledStrip}
            open={openSection === "led-strip"}
            onToggle={() => toggle("led-strip")}
          >
            <View style={styles.pillRow}>
              <RadioPill label="Yes" selected={cfg.ledStrip === "Yes"} onPress={() => set("ledStrip")("Yes")} />
              <RadioPill label="No" selected={cfg.ledStrip === "No"} onPress={() => set("ledStrip")("No")} />
            </View>
          </OptionSection>
        )}

        {showWardrobeBlum && (
          <OptionSection
            title="Blum Runner Upgrade"
            value={cfg.blumRunnerUpgrade ?? undefined}
            complete={complete["blum-runner"]}
            open={openSection === "blum-runner"}
            onToggle={() => toggle("blum-runner")}
          >
            <View style={styles.pillRow}>
              <RadioPill label="Yes" selected={cfg.blumRunnerUpgrade === "Yes"} onPress={() => set("blumRunnerUpgrade")("Yes")} />
              <RadioPill label="No" selected={cfg.blumRunnerUpgrade === "No"} onPress={() => set("blumRunnerUpgrade")("No")} />
            </View>
          </OptionSection>
        )}

        <View style={styles.remarksBlock}>
          <Text style={styles.subLabel}>Remarks</Text>
          <TextInput
            style={styles.remarksInput}
            placeholder="Enter if any"
            multiline
            numberOfLines={3}
            value={cfg.remarks}
            onChangeText={set("remarks")}
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.footerPrice}>
          <Text style={styles.footerPriceText}>${displayPrices.discounted.toFixed(2)}</Text>
          {displayPrices.discounted !== displayPrices.original && (
            <Text style={styles.footerOriginalText}>${displayPrices.original.toFixed(2)}</Text>
          )}
        </View>
        <View style={styles.footerButton}>
          <PrimaryButton label="Add to cart" disabled={!isFormValid} onPress={() => setShowCartModal(true)} />
        </View>
      </View>

      <Modal visible={showCartModal} transparent animationType="fade" onRequestClose={() => setShowCartModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add to {selectedRoomName || "room"}?</Text>
            <Text style={styles.modalPrice}>${displayPrices.discounted.toFixed(2)}</Text>
            {!!cartError && <Text style={styles.modalError}>{cartError}</Text>}
            <PrimaryButton label={`Add to ${selectedRoomName || "room"}`} busy={saving} onPress={handleConfirmAdd} />
            <Pressable style={styles.modalCancel} onPress={() => setShowCartModal(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={showSuccess} transparent animationType="fade" onRequestClose={() => setShowSuccess(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Added to {selectedRoomName || "room"}</Text>
            <PrimaryButton
              label="Back to rooms"
              onPress={() => {
                setShowSuccess(false);
                navigation.navigate("RoomSelection");
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: brand.cream },
  screen: { flex: 1, backgroundColor: brand.cream },
  scrollContent: { padding: 16, paddingBottom: 24 },
  header: { flexDirection: "row", gap: 14, marginBottom: 16, alignItems: "center" },
  headerImage: { width: 72, height: 72, borderRadius: 12, backgroundColor: "#fff" },
  headerImagePlaceholder: { width: 72, height: 72, borderRadius: 12, backgroundColor: "#F3F1EC" },
  headerInfo: { flex: 1 },
  headerCode: { fontSize: 16, fontWeight: "700", color: brand.dark },
  headerPrice: { fontSize: 20, fontWeight: "700", color: brand.text, marginTop: 2 },
  headerOriginal: { fontSize: 12, color: brand.muted, textDecorationLine: "line-through" },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  swatchRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  subLabel: { fontSize: 12, fontWeight: "600", color: brand.muted, marginBottom: 6, marginTop: 4 },
  emptyNote: { fontSize: 12, color: brand.muted },
  remarksBlock: { marginTop: 4, marginBottom: 100 },
  remarksInput: {
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: brand.text,
    backgroundColor: "#fff",
    minHeight: 72,
    textAlignVertical: "top",
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: brand.border,
  },
  footerPrice: { flex: 1 },
  footerPriceText: { fontSize: 18, fontWeight: "700", color: brand.dark },
  footerOriginalText: { fontSize: 11, color: brand.muted, textDecorationLine: "line-through" },
  footerButton: { width: 160 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center", padding: 24 },
  modalCard: { backgroundColor: "#fff", borderRadius: 16, padding: 20, width: "100%", gap: 12 },
  modalTitle: { fontSize: 16, fontWeight: "700", color: brand.dark, textAlign: "center" },
  modalPrice: { fontSize: 20, fontWeight: "700", color: brand.text, textAlign: "center" },
  modalError: { fontSize: 12, color: brand.danger, textAlign: "center" },
  modalCancel: { alignItems: "center", paddingVertical: 8 },
  modalCancelText: { fontSize: 13, color: brand.muted, fontWeight: "600" },
});
