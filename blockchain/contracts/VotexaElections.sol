// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title VotexaElections
/// @notice Testnet demonstration of wallet-based elections. NOT a secret ballot:
///         transaction calldata publicly links a wallet to the candidate it chose.
contract VotexaElections is AccessControl {
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");

    uint256 public constant MAX_CANDIDATES = 20;
    uint256 public constant MAX_VOTER_BATCH = 200;
    uint256 public constant MAX_TITLE_LENGTH = 120;
    uint256 public constant MAX_DESCRIPTION_LENGTH = 1000;
    uint256 public constant MAX_NAME_LENGTH = 80;

    enum Status {
        Upcoming,
        Active,
        Ended,
        Cancelled
    }

    struct Election {
        string title;
        string description;
        uint64 startTime;
        uint64 endTime;
        uint32 candidateCount;
        uint32 eligibleCount;
        uint32 totalVotes;
        bool cancelled;
        bool closed;
    }

    struct Candidate {
        string name;
        uint32 voteCount;
    }

    uint256 public electionCount;

    mapping(uint256 => Election) private _elections;
    // Candidate IDs start at 1.
    mapping(uint256 => mapping(uint256 => Candidate)) private _candidates;
    mapping(uint256 => mapping(address => bool)) public isEligible;
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    event ElectionCreated(uint256 indexed electionId, string title, uint64 startTime, uint64 endTime);
    event ElectionUpdated(uint256 indexed electionId);
    event ElectionCancelled(uint256 indexed electionId);
    event ElectionClosed(uint256 indexed electionId, uint32 totalVotes);
    event CandidateAdded(uint256 indexed electionId, uint256 indexed candidateId, string name);
    event VoterEligibilityChanged(uint256 indexed electionId, address indexed voter, bool eligible);
    /// @dev Deliberately omits the candidate ID (it is still visible in calldata).
    event VoteCast(uint256 indexed electionId, address indexed voter);

    error ElectionNotFound();
    error ElectionLocked();
    error ElectionIsCancelled();
    error InvalidTimeRange();
    error InvalidText();
    error TooManyCandidates();
    error NotEnoughCandidates();
    error InvalidCandidate();
    error InvalidBatch();
    error ZeroAddress();
    error NotEligible();
    error AlreadyVoted();
    error VotingNotStarted();
    error VotingEnded();
    error ElectionNotEnded();
    error AlreadyClosed();

    constructor(address initialAdmin) {
        if (initialAdmin == address(0)) revert ZeroAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
        _grantRole(ADMIN_ROLE, initialAdmin);
    }

    modifier exists(uint256 electionId) {
        if (electionId == 0 || electionId > electionCount) revert ElectionNotFound();
        _;
    }

    /// @dev Configuration is frozen once voting starts or the election is cancelled.
    modifier editable(uint256 electionId) {
        if (electionId == 0 || electionId > electionCount) revert ElectionNotFound();
        Election storage e = _elections[electionId];
        if (e.cancelled) revert ElectionIsCancelled();
        if (block.timestamp >= e.startTime) revert ElectionLocked();
        _;
    }

    // ---------------------------------------------------------------- admin

    function createElection(
        string calldata title,
        string calldata description,
        uint64 startTime,
        uint64 endTime
    ) external onlyRole(ADMIN_ROLE) returns (uint256 electionId) {
        _validate(title, description, startTime, endTime);
        electionId = ++electionCount;
        Election storage e = _elections[electionId];
        e.title = title;
        e.description = description;
        e.startTime = startTime;
        e.endTime = endTime;
        emit ElectionCreated(electionId, title, startTime, endTime);
    }

    function updateElection(
        uint256 electionId,
        string calldata title,
        string calldata description,
        uint64 startTime,
        uint64 endTime
    ) external onlyRole(ADMIN_ROLE) editable(electionId) {
        _validate(title, description, startTime, endTime);
        Election storage e = _elections[electionId];
        e.title = title;
        e.description = description;
        e.startTime = startTime;
        e.endTime = endTime;
        emit ElectionUpdated(electionId);
    }

    function addCandidate(uint256 electionId, string calldata name)
        external
        onlyRole(ADMIN_ROLE)
        editable(electionId)
        returns (uint256 candidateId)
    {
        uint256 length = bytes(name).length;
        if (length == 0 || length > MAX_NAME_LENGTH) revert InvalidText();
        Election storage e = _elections[electionId];
        if (e.candidateCount >= MAX_CANDIDATES) revert TooManyCandidates();
        candidateId = ++e.candidateCount;
        _candidates[electionId][candidateId].name = name;
        emit CandidateAdded(electionId, candidateId, name);
    }

    function setVoterEligibility(uint256 electionId, address[] calldata voters, bool eligible)
        external
        onlyRole(ADMIN_ROLE)
        editable(electionId)
    {
        if (voters.length == 0 || voters.length > MAX_VOTER_BATCH) revert InvalidBatch();
        Election storage e = _elections[electionId];
        for (uint256 i; i < voters.length; ++i) {
            address voter = voters[i];
            if (voter == address(0)) revert ZeroAddress();
            if (isEligible[electionId][voter] == eligible) continue;
            isEligible[electionId][voter] = eligible;
            if (eligible) ++e.eligibleCount;
            else --e.eligibleCount;
            emit VoterEligibilityChanged(electionId, voter, eligible);
        }
    }

    /// @notice Cancel an election that has not started yet.
    function cancelElection(uint256 electionId) external onlyRole(ADMIN_ROLE) editable(electionId) {
        _elections[electionId].cancelled = true;
        emit ElectionCancelled(electionId);
    }

    /// @notice Mark an ended election as officially closed. Tallies are unaffected.
    function closeElection(uint256 electionId) external onlyRole(ADMIN_ROLE) exists(electionId) {
        if (getStatus(electionId) != Status.Ended) revert ElectionNotEnded();
        Election storage e = _elections[electionId];
        if (e.closed) revert AlreadyClosed();
        e.closed = true;
        emit ElectionClosed(electionId, e.totalVotes);
    }

    // ---------------------------------------------------------------- voting

    function vote(uint256 electionId, uint256 candidateId) external exists(electionId) {
        Election storage e = _elections[electionId];
        if (e.cancelled) revert ElectionIsCancelled();
        if (block.timestamp < e.startTime) revert VotingNotStarted();
        if (block.timestamp >= e.endTime) revert VotingEnded();
        if (e.candidateCount < 2) revert NotEnoughCandidates();
        if (!isEligible[electionId][msg.sender]) revert NotEligible();
        if (hasVoted[electionId][msg.sender]) revert AlreadyVoted();
        if (candidateId == 0 || candidateId > e.candidateCount) revert InvalidCandidate();

        hasVoted[electionId][msg.sender] = true;
        ++e.totalVotes;
        ++_candidates[electionId][candidateId].voteCount;
        emit VoteCast(electionId, msg.sender);
    }

    // ---------------------------------------------------------------- views

    function getStatus(uint256 electionId) public view exists(electionId) returns (Status) {
        Election storage e = _elections[electionId];
        if (e.cancelled) return Status.Cancelled;
        if (block.timestamp < e.startTime) return Status.Upcoming;
        if (block.timestamp < e.endTime) return Status.Active;
        return Status.Ended;
    }

    function getElection(uint256 electionId) external view exists(electionId) returns (Election memory) {
        return _elections[electionId];
    }

    function getCandidateNames(uint256 electionId) external view exists(electionId) returns (string[] memory names) {
        uint256 count = _elections[electionId].candidateCount;
        names = new string[](count);
        for (uint256 i; i < count; ++i) names[i] = _candidates[electionId][i + 1].name;
    }

    /// @notice Tallies, available through this getter only after voting ends.
    /// @dev Contract storage is public, so this is a display rule, not confidentiality.
    function getResults(uint256 electionId) external view returns (uint32[] memory votes) {
        if (getStatus(electionId) != Status.Ended) revert ElectionNotEnded();
        uint256 count = _elections[electionId].candidateCount;
        votes = new uint32[](count);
        for (uint256 i; i < count; ++i) votes[i] = _candidates[electionId][i + 1].voteCount;
    }

    function _validate(string calldata title, string calldata description, uint64 startTime, uint64 endTime)
        private
        view
    {
        uint256 titleLength = bytes(title).length;
        if (titleLength == 0 || titleLength > MAX_TITLE_LENGTH) revert InvalidText();
        if (bytes(description).length > MAX_DESCRIPTION_LENGTH) revert InvalidText();
        if (startTime <= block.timestamp || endTime <= startTime) revert InvalidTimeRange();
    }
}
