import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-toolbox/network-helpers";

const HOUR = 3600;

async function deploy() {
  const [admin, alice, bob, carol, mallory] = await ethers.getSigners();
  const votexa = await ethers.deployContract("VotexaElections", [admin.address]);
  return { votexa, admin, alice, bob, carol, mallory };
}

/** Election #1: two candidates, alice and bob eligible, starts in one hour. */
async function ready() {
  const f = await deploy();
  const start = (await time.latest()) + HOUR;
  const end = start + HOUR;
  await f.votexa.createElection("Council", "Student council", start, end);
  await f.votexa.addCandidate(1, "Asha");
  await f.votexa.addCandidate(1, "Ravi");
  await f.votexa.setVoterEligibility(1, [f.alice.address, f.bob.address], true);
  return { ...f, start, end };
}

describe("VotexaElections", () => {
  describe("election creation", () => {
    it("stores the election and emits ElectionCreated", async () => {
      const { votexa } = await loadFixture(deploy);
      const start = (await time.latest()) + HOUR;
      await expect(votexa.createElection("Council", "d", start, start + HOUR))
        .to.emit(votexa, "ElectionCreated")
        .withArgs(1, "Council", start, start + HOUR);
      const e = await votexa.getElection(1);
      expect(e.title).to.equal("Council");
      expect(await votexa.getStatus(1)).to.equal(0);
    });

    it("rejects bad times and bad text", async () => {
      const { votexa } = await loadFixture(deploy);
      const now = await time.latest();
      await expect(votexa.createElection("t", "", now - 1, now + HOUR)).to.be.revertedWithCustomError(votexa, "InvalidTimeRange");
      await expect(votexa.createElection("t", "", now + HOUR, now + HOUR)).to.be.revertedWithCustomError(votexa, "InvalidTimeRange");
      await expect(votexa.createElection("", "", now + HOUR, now + 2 * HOUR)).to.be.revertedWithCustomError(votexa, "InvalidText");
      await expect(votexa.createElection("t", "x".repeat(1001), now + HOUR, now + 2 * HOUR)).to.be.revertedWithCustomError(votexa, "InvalidText");
    });

    it("allows edits before start only", async () => {
      const { votexa, start, end } = await loadFixture(ready);
      await expect(votexa.updateElection(1, "New", "New description", start, end)).to.emit(votexa, "ElectionUpdated");
      expect((await votexa.getElection(1)).description).to.equal("New description");
      await time.increaseTo(start);
      await expect(votexa.updateElection(1, "x", "y", start + HOUR, end + HOUR)).to.be.revertedWithCustomError(votexa, "ElectionLocked");
    });
  });

  describe("candidates", () => {
    it("adds candidates and emits CandidateAdded", async () => {
      const { votexa } = await loadFixture(ready);
      await expect(votexa.addCandidate(1, "Meera")).to.emit(votexa, "CandidateAdded").withArgs(1, 3, "Meera");
      expect(await votexa.getCandidateNames(1)).to.deep.equal(["Asha", "Ravi", "Meera"]);
    });

    it("enforces name, limit and start-time rules", async () => {
      const { votexa, start } = await loadFixture(ready);
      await expect(votexa.addCandidate(1, "")).to.be.revertedWithCustomError(votexa, "InvalidText");
      for (let i = 0; i < 18; i++) await votexa.addCandidate(1, `C${i}`);
      await expect(votexa.addCandidate(1, "extra")).to.be.revertedWithCustomError(votexa, "TooManyCandidates");
      await time.increaseTo(start);
      await expect(votexa.addCandidate(1, "late")).to.be.revertedWithCustomError(votexa, "ElectionLocked");
    });
  });

  describe("voter authorization", () => {
    it("registers, revokes and counts without double counting", async () => {
      const { votexa, alice, carol } = await loadFixture(ready);
      await expect(votexa.setVoterEligibility(1, [carol.address], true))
        .to.emit(votexa, "VoterEligibilityChanged")
        .withArgs(1, carol.address, true);
      await votexa.setVoterEligibility(1, [alice.address], true);
      expect((await votexa.getElection(1)).eligibleCount).to.equal(3);
      await votexa.setVoterEligibility(1, [carol.address], false);
      expect((await votexa.getElection(1)).eligibleCount).to.equal(2);
      expect(await votexa.isEligible(1, carol.address)).to.equal(false);
    });

    it("rejects empty, oversized, zero-address and late changes", async () => {
      const { votexa, start, carol } = await loadFixture(ready);
      await expect(votexa.setVoterEligibility(1, [], true)).to.be.revertedWithCustomError(votexa, "InvalidBatch");
      await expect(votexa.setVoterEligibility(1, Array(201).fill(carol.address), true)).to.be.revertedWithCustomError(votexa, "InvalidBatch");
      await expect(votexa.setVoterEligibility(1, [ethers.ZeroAddress], true)).to.be.revertedWithCustomError(votexa, "ZeroAddress");
      await time.increaseTo(start);
      await expect(votexa.setVoterEligibility(1, [carol.address], true)).to.be.revertedWithCustomError(votexa, "ElectionLocked");
    });
  });

  describe("voting", () => {
    it("records a vote and emits VoteCast", async () => {
      const { votexa, alice, start } = await loadFixture(ready);
      await time.increaseTo(start);
      await expect(votexa.connect(alice).vote(1, 2)).to.emit(votexa, "VoteCast").withArgs(1, alice.address);
      expect(await votexa.hasVoted(1, alice.address)).to.equal(true);
      expect((await votexa.getElection(1)).totalVotes).to.equal(1);
    });

    it("prevents duplicate voting", async () => {
      const { votexa, alice, start } = await loadFixture(ready);
      await time.increaseTo(start);
      await votexa.connect(alice).vote(1, 1);
      await expect(votexa.connect(alice).vote(1, 2)).to.be.revertedWithCustomError(votexa, "AlreadyVoted");
    });

    it("prevents unauthorized voting, including by the admin", async () => {
      const { votexa, admin, mallory, start } = await loadFixture(ready);
      await time.increaseTo(start);
      await expect(votexa.connect(mallory).vote(1, 1)).to.be.revertedWithCustomError(votexa, "NotEligible");
      await expect(votexa.connect(admin).vote(1, 1)).to.be.revertedWithCustomError(votexa, "NotEligible");
    });

    it("rejects invalid candidates and unknown elections", async () => {
      const { votexa, alice, start } = await loadFixture(ready);
      await time.increaseTo(start);
      await expect(votexa.connect(alice).vote(1, 0)).to.be.revertedWithCustomError(votexa, "InvalidCandidate");
      await expect(votexa.connect(alice).vote(1, 3)).to.be.revertedWithCustomError(votexa, "InvalidCandidate");
      await expect(votexa.connect(alice).vote(9, 1)).to.be.revertedWithCustomError(votexa, "ElectionNotFound");
    });

    it("rejects votes before the start and after the end", async () => {
      const { votexa, alice, end } = await loadFixture(ready);
      await expect(votexa.connect(alice).vote(1, 1)).to.be.revertedWithCustomError(votexa, "VotingNotStarted");
      await time.increaseTo(end);
      await expect(votexa.connect(alice).vote(1, 1)).to.be.revertedWithCustomError(votexa, "VotingEnded");
    });

    it("needs at least two candidates", async () => {
      const { votexa, alice } = await loadFixture(deploy);
      const start = (await time.latest()) + HOUR;
      await votexa.createElection("t", "", start, start + HOUR);
      await votexa.addCandidate(1, "Only");
      await votexa.setVoterEligibility(1, [alice.address], true);
      await time.increaseTo(start);
      await expect(votexa.connect(alice).vote(1, 1)).to.be.revertedWithCustomError(votexa, "NotEnoughCandidates");
    });

    it("counts votes accurately and hides tallies until the end", async () => {
      const { votexa, alice, bob, carol, start, end } = await loadFixture(ready);
      await votexa.setVoterEligibility(1, [carol.address], true);
      await time.increaseTo(start);
      await votexa.connect(alice).vote(1, 2);
      await votexa.connect(bob).vote(1, 2);
      await votexa.connect(carol).vote(1, 1);
      await expect(votexa.getResults(1)).to.be.revertedWithCustomError(votexa, "ElectionNotEnded");
      await time.increaseTo(end);
      expect(await votexa.getResults(1)).to.deep.equal([1n, 2n]);
      expect((await votexa.getElection(1)).totalVotes).to.equal(3);
    });
  });

  describe("administration", () => {
    it("blocks every admin function for non-admins", async () => {
      const { votexa, mallory, start, end } = await loadFixture(ready);
      const m = votexa.connect(mallory);
      const calls = [
        () => m.createElection("t", "", start, end),
        () => m.updateElection(1, "t", "", start, end),
        () => m.addCandidate(1, "x"),
        () => m.setVoterEligibility(1, [mallory.address], true),
        () => m.cancelElection(1),
        () => m.closeElection(1),
      ];
      for (const call of calls) {
        await expect(call()).to.be.revertedWithCustomError(votexa, "AccessControlUnauthorizedAccount");
      }
    });

    it("cancels only before start", async () => {
      const { votexa, alice, start } = await loadFixture(ready);
      await expect(votexa.cancelElection(1)).to.emit(votexa, "ElectionCancelled").withArgs(1);
      expect(await votexa.getStatus(1)).to.equal(3);
      await time.increaseTo(start);
      await expect(votexa.connect(alice).vote(1, 1)).to.be.revertedWithCustomError(votexa, "ElectionIsCancelled");
    });

    it("cannot cancel or close a running election", async () => {
      const { votexa, start } = await loadFixture(ready);
      await time.increaseTo(start);
      await expect(votexa.cancelElection(1)).to.be.revertedWithCustomError(votexa, "ElectionLocked");
      await expect(votexa.closeElection(1)).to.be.revertedWithCustomError(votexa, "ElectionNotEnded");
    });

    it("closes once after the end and keeps tallies", async () => {
      const { votexa, alice, start, end } = await loadFixture(ready);
      await time.increaseTo(start);
      await votexa.connect(alice).vote(1, 1);
      await time.increaseTo(end);
      await expect(votexa.closeElection(1)).to.emit(votexa, "ElectionClosed").withArgs(1, 1);
      await expect(votexa.closeElection(1)).to.be.revertedWithCustomError(votexa, "AlreadyClosed");
      expect(await votexa.getResults(1)).to.deep.equal([1n, 0n]);
    });
  });
});
