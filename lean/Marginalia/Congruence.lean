import Marginalia.Attr

/-! # 合同式 (content/notes/number-theory/congruence.mdx) -/

namespace Marginalia

/-- `a ≡ b (mod n)`: `n` divides `a - b`. -/
@[wiki "congruence-modulo"]
def ModEq (n a b : Int) : Prop := n ∣ a - b

notation:50 a " ≡ " b " [MOD " n "]" => ModEq n a b

@[wiki "congruence-equivalence"]
theorem ModEq.equivalence (n : Int) :
    (∀ a, a ≡ a [MOD n]) ∧
    (∀ a b, a ≡ b [MOD n] → b ≡ a [MOD n]) ∧
    (∀ a b c, a ≡ b [MOD n] → b ≡ c [MOD n] → a ≡ c [MOD n]) := by
  refine ⟨fun a => ⟨0, by simp⟩, fun a b ⟨k, h⟩ => ⟨-k, by grind⟩,
    fun a b c ⟨k, h⟩ ⟨l, h'⟩ => ⟨k + l, by grind⟩⟩

@[wiki "congruence-respects-operations"]
theorem ModEq.add_mul {n a a' b b' : Int} (ha : a ≡ a' [MOD n]) (hb : b ≡ b' [MOD n]) :
    a + b ≡ a' + b' [MOD n] ∧ a * b ≡ a' * b' [MOD n] := by
  obtain ⟨k, hk⟩ := ha
  obtain ⟨l, hl⟩ := hb
  exact ⟨⟨k + l, by grind⟩, ⟨a * l + k * b', by grind⟩⟩

@[wiki "congruent-to-remainder"]
theorem ModEq.remainder {n : Int} (hn : 0 < n) (a : Int) :
    0 ≤ a % n ∧ a % n < n ∧ a ≡ a % n [MOD n] ∧
    ∀ r, 0 ≤ r → r < n → a ≡ r [MOD n] → r = a % n := by
  refine ⟨Int.emod_nonneg a (by omega), Int.emod_lt_of_pos a hn, ⟨a / n, ?_⟩, ?_⟩
  · have := Int.mul_ediv_add_emod a n
    omega
  · -- `a = r + n * k`, so `a % n = r % n = r`.
    intro r h0 hr ⟨k, hk⟩
    have ha : a = r + n * k := by omega
    rw [ha, Int.add_mul_emod_self_left, Int.emod_eq_of_lt h0 hr]

end Marginalia
