import type { Category } from "@spree/sdk";
import { describe, expect, it } from "vitest";
import {
  isTcgShopProduct,
  isTcgSupplierProduct,
  mtgDeckFormatForName,
  tcgCatalogTagsForProduct,
  tcgFormatForName,
} from "../../../supabase/functions/_shared/tcg-shop";
import { readTcgFormat, tcgNavigation } from "./tcg-navigation";

describe("TCG storefront", () => {
  it("promotes game categories while keeping their canonical permalinks", () => {
    const category = (id: string, permalink: string, children: Category[] = []) =>
      ({ id, permalink, children } as Category);
    const navigation = tcgNavigation([
      category("root-cards", "tcg", [
        category("one-piece", "tcg/one-piece"),
        category("magic", "tcg/mtg"),
        category("other", "tcg/otros"),
      ]),
      category("board", "board_games"),
    ]);
    expect(navigation).toEqual([
      expect.objectContaining({ id: "magic", name: "Magic: The Gathering", permalink: "tcg/mtg" }),
      expect.objectContaining({ id: "one-piece", name: "One Piece Card Game", permalink: "tcg/one-piece" }),
    ]);
  });

  it("excludes incidental collectibles and generic accessories", () => {
    expect(isTcgShopProduct("Panini One Piece Stickers", "tcg/one-piece")).toBe(false);
    expect(isTcgShopProduct("Army Painter", "tcg/otros")).toBe(false);
    expect(isTcgShopProduct("Sleeves", "accessories")).toBe(false);
    expect(isTcgShopProduct("One Piece Official Sleeves English", "tcg/one-piece")).toBe(false);
  });

  it("accepts only confirmed Spanish or English retail editions", () => {
    expect(isTcgSupplierProduct("One Piece Japanese 4th Anniversary Set English", "tcg/one-piece")).toBe(true);
    expect(isTcgSupplierProduct("Magic Collector Booster Alemán", "tcg/mtg")).toBe(false);
    expect(isTcgSupplierProduct("Magic Collector Booster", "tcg/mtg", { Idioma: "Español" })).toBe(true);
    expect(isTcgSupplierProduct("Magic Collector Booster", "tcg/mtg")).toBe(false);
    expect(isTcgSupplierProduct("Magic Collector Booster English", "tcg/mtg", { Idioma: "Francés" })).toBe(false);
  });

  it("excludes presentations and prerelease kits while keeping ordinary sealed releases", () => {
    expect(isTcgShopProduct("Presentación: MTG Inglés (5+1)", "tcg/mtg")).toBe(false);
    expect(isTcgShopProduct("Vanguard Sneak Preview Kit Inglés", "tcg/vanguard")).toBe(false);
    expect(isTcgShopProduct("MTG Prerelease Pack Español", "tcg/mtg")).toBe(false);
    expect(isTcgShopProduct("MTG Play Booster Display Español", "tcg/mtg")).toBe(true);
  });

  it("distinguishes decks, boosters, collections and game accessories", () => {
    expect(tcgFormatForName("Magic Commander Legends Booster Box")).toBe("boosters");
    expect(tcgFormatForName("Gundam Starter Deck Display")).toBe("decks");
    expect(tcgFormatForName("One Piece Limited Card Pack")).toBe("sets");
    expect(tcgFormatForName("One Piece Deck Sleeves")).toBe("accessories");
    expect(readTcgFormat("unknown")).toBeUndefined();
  });

  it("tags individual Commander and Standard decks only within Magic", () => {
    expect(tcgCatalogTagsForProduct("Fallout Science! Commander Deck Inglés", "tcg/mtg")).toEqual([
      "bison-tcg-catalog", "bison-format:decks", "bison-format:commander",
    ]);
    expect(tcgCatalogTagsForProduct("Magic mazo premontado Estándar español", "tcg/mtg")).toEqual([
      "bison-tcg-catalog", "bison-format:decks", "bison-format:standard",
    ]);
    expect(readTcgFormat("standard", "tcg/mtg")).toBe("standard");
    expect(readTcgFormat("standard", "tcg/yugioh")).toBeUndefined();
  });

  it("ignores cartons and leaves ambiguous starter kits out of Magic deck subformats", () => {
    expect(isTcgSupplierProduct("Commander Display 4 Decks Fallout Inglés", "tcg/mtg")).toBe(false);
    expect(isTcgSupplierProduct("Arena Starter Kit (12 mazos) Bloomburrow Español", "tcg/mtg")).toBe(false);
    expect(isTcgSupplierProduct("Magic Final Fantasy Starter Kit Inglés", "tcg/mtg")).toBe(false);
    expect(isTcgSupplierProduct("Magic Challenger Deck Standard Inglés", "tcg/mtg")).toBe(true);
    expect(mtgDeckFormatForName("Magic Standard Commander Deck Inglés")).toBeUndefined();
    expect(mtgDeckFormatForName("Magic Commander Legends Booster Box Inglés")).toBeUndefined();
    expect(mtgDeckFormatForName("Magic Standard / Pioneer Challenger Deck Inglés")).toBeUndefined();
  });
});
