// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {VviToken} from "./VviToken.sol";

contract Bridge is Ownable {
    VviToken public immutable token;

    mapping(uint256 => bool) public processedNonces;

    uint256 public nonce;

    event Deposit(
        address indexed from,
        uint256 amount,
        uint256 nonce
    );

    event Redeemed(
        address indexed to,
        uint256 amount,
        uint256 nonce
    );

    constructor(address _tokenAddress, address _initialOwner) Ownable(_initialOwner) {
        token = VviToken(_tokenAddress);
    }

    function deposit(uint256 _amount) public {
        require(_amount > 0, "Bridge: amount must be greater than 0");

        token.transferFrom(msg.sender, address(this), _amount);
        token.burn(_amount);

        emit Deposit(msg.sender, _amount, nonce);
        nonce++;
    }

    function redeem(address _to, uint256 _amount, uint256 _nonce) public onlyOwner {
        require(!processedNonces[_nonce], "Bridge: transfer already processed");

        processedNonces[_nonce] = true;
        token.mint(_to, _amount);

        emit Redeemed(_to, _amount, _nonce);
    }
}