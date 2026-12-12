export function listNames(names: string[]): string {
    if (names.length === 0) {
        return "";
    }
    if (names.length === 1) {
        return names[0];
    }
    if (names.length === 2) {
        return names[0] + " and " + names[1];
    }
    return names.slice(0, names.length - 1).join(", ") + ", and " + names[names.length - 1];
}

export function listNamesAndI(names: string[]) {
    if (names.length === 0) return 'I';
    if (names.length === 1) return `${names[0]} and I`;
    return names.slice(0, names.length - 1).join(", ") + "and I";
}

export function listFullName(name: string[]): string {
    const newName = name.filter(str => str.trim() !== "");
    return newName.join(" ").trim();
}

export function listVotes(votes: string[]): string {
    if (votes.length === 0) {
        return "";
    }
    if (votes.length === 1) {
        return votes[0];
    }
    if (votes.length === 2) {
        return votes[0] + " to " + votes[1];
    }
    return votes.slice(0, votes.length - 1).join(` - `) + ` - ` + votes[votes.length - 1];
}
