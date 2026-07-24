const ROLE_ORDER = ['operator', 'admin'];

function normalizeRole(role) {
    if (typeof role !== 'string') {
        return 'operator';
    }

    const normalized = role.trim().toLowerCase();
    // Map all legacy roles to 'operator'
    if (['user', 'viewer', 'supervisor'].includes(normalized)) {
        return 'operator';
    }
    return normalized === 'admin' ? 'admin' : 'operator';
}

function isValidRole(role) {
    return ROLE_ORDER.includes(normalizeRole(role));
}

function roleRank(role) {
    const normalized = normalizeRole(role);
    const index = ROLE_ORDER.indexOf(normalized);
    return index === -1 ? -1 : index;
}

function hasMinimumRole(role, minimumRole) {
    return roleRank(role) >= roleRank(minimumRole);
}

function hasAnyRole(role, allowedRoles = []) {
    const normalized = normalizeRole(role);
    return allowedRoles.map(normalizeRole).includes(normalized);
}

module.exports = {
    ROLE_ORDER,
    normalizeRole,
    isValidRole,
    roleRank,
    hasMinimumRole,
    hasAnyRole,
};

